/**
 * FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129 (R-WT-002, R-WT-003): `journey handoff`
 * y `journey relevo --escribir` retiran los worktrees integrados y limpios de los tickets
 * entregados de la jornada y dicen cuánto liberaron. Todo corre en un repositorio git temporal.
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { journeyRelevoCommand } from "../packages/cli/src/commands.js";
import { journeyHandoffCommand } from "../packages/cli/src/journey-handoff.js";
import { journeyWorktreeCommand } from "../packages/cli/src/worktree.js";
import {
  createJourney,
  defaultPaths,
  resolveAuthorizedProject,
} from "../packages/engine/src/index.js";
import type { EjecutorDeGit } from "../packages/engine/src/index.js";
import { crearEntornoOla, crearJornada, enJornada, ticketEn } from "./helpers/ola.js";
import {
  type Laboratorio,
  PROYECTO,
  crearLaboratorio,
  gitRegistrado,
  procesoSimulado,
} from "./helpers/worktree-lab.js";

const JOR = "JOR-20261129";
const FEATURE = "retiro";
const idDe = (slug: string): string => `FEATURE-WT-${slug.toUpperCase()}-20261008`;
const ENTREGADOS = ["uno", "dos", "tres"];
const TICKETS = [...ENTREGADOS, "sucio", "vivo", "plan"];
const PID_AJENO = 424242;
const AHORA = () => new Date("2026-11-29T12:00:00Z");

let lab: Laboratorio | undefined;
let otro: ReturnType<typeof crearEntornoOla> | undefined;
afterEach(() => {
  vi.unstubAllEnvs();
  lab?.limpiar();
  otro?.limpiar();
  lab = undefined;
  otro = undefined;
});

function montar() {
  lab = crearLaboratorio({ capacidad: 10 });
  const l = lab;
  const paths = defaultPaths(l.root);
  for (const slug of TICKETS)
    ticketEn(l.root, idDe(slug), slug === "plan" ? "planned" : "awaiting_user_tests");
  mkdirSync(join(l.root, ".valmen", "features", FEATURE, "spec", "x"), { recursive: true });
  const lineas = [
    `feature: ${FEATURE}`,
    "sprints:",
    "  - id: S1",
    "    goal: Meta",
    "    tickets:",
  ];
  for (const slug of TICKETS)
    lineas.push(
      `      - id: ${idDe(slug)}`,
      "        title: Ticket",
      "        depends_on: []",
    );
  lineas.push(
    "coverage:",
    "  - requirement: R-WT-X",
    "    covered_by:",
    `      - ${idDe("uno")}`,
    "gaps: []",
    "",
  );
  const carpetaF = join(l.root, ".valmen", "features", FEATURE);
  writeFileSync(join(carpetaF, "tickets.yaml"), lineas.join("\n"), "utf8");
  writeFileSync(
    join(carpetaF, "feature.md"),
    `---\nschema_version: 2\nid: ${FEATURE}\ntitle: ${FEATURE}\nstate: decomposed\ncreated: 2026-11-29\nupdated: 2026-11-29\n---\n\n# ${FEATURE}\n`,
    "utf8",
  );
  writeFileSync(
    join(carpetaF, "spec", "x", "spec.md"),
    "### Requirement: R-WT-X — El sistema DEBE retirar\n\nTexto.\n",
    "utf8",
  );
  l.git("add", "-A");
  l.git("commit", "-q", "-m", "tickets");
  const base = { home: l.home, proceso: procesoSimulado().ejecutor };
  for (const slug of TICKETS)
    expect(
      journeyWorktreeCommand(paths, ["create"], { id: idDe(slug) }, base).exitCode,
    ).toBe(0);
  const ruta = (nombre: string): string => join(l.root, ".claude", "worktrees", nombre);
  l.git("worktree", "add", "--detach", ruta("listo"), "main");
  writeFileSync(join(ruta("ticket-sucio"), "x.txt"), "x\n");
  const capacidad = join(l.home, ".valmen", "machine-capacity.json");
  const datos = JSON.parse(readFileSync(capacidad, "utf8")) as {
    reservations: { ticketId: string; pid?: number }[];
  };
  for (const r of datos.reservations) if (r.ticketId === idDe("vivo")) r.pid = PID_AJENO;
  writeFileSync(capacidad, JSON.stringify(datos));
  const project = resolveAuthorizedProject({ projectId: PROYECTO, home: l.home });
  createJourney(project, {
    revisionId: "rev-1",
    journeyId: JOR,
    occurredAt: "2026-11-29T10:00:00.000Z",
    tickets: TICKETS.map((slug, i) => enJornada(idDe(slug), i + 1)),
  });
  const procesoVivo = (pid: number): boolean => pid === PID_AJENO;
  return { l, ruta, procesoVivo };
}

function handoff(m: ReturnType<typeof montar>, git?: EjecutorDeGit) {
  return journeyHandoffCommand(
    { id: JOR, project: PROYECTO },
    {
      home: m.l.home,
      root: m.l.root,
      ahora: AHORA,
      procesoVivo: m.procesoVivo,
      ...(git === undefined ? {} : { git }),
    },
  );
}

function relevo(m: ReturnType<typeof montar>, git?: EjecutorDeGit) {
  return journeyRelevoCommand(
    { journey: JOR, escribir: true, project: PROYECTO },
    {
      home: m.l.home,
      root: m.l.root,
      ahora: AHORA,
      retiro: {
        home: m.l.home,
        procesoVivo: m.procesoVivo,
        ...(git === undefined ? {} : { git }),
      },
    },
  );
}

const tramo = (l: Laboratorio) =>
  JSON.parse(
    readFileSync(join(l.root, ".valmen", "journeys", JOR, "tramo-1.json"), "utf8"),
  ) as {
    worktrees: { ticketId: string }[];
    retiro?: { retirados: unknown[]; aviso: string | null };
  };

describe("journey handoff retira los worktrees de la jornada (R-WT-002)", () => {
  it("C1, C2, C3, C11, C14: retira los tres entregados, borra sus ramas, dice cuántos y los bytes, sin --force ni -D y con CLAUDECODE", () => {
    const m = montar();
    vi.stubEnv("CLAUDECODE", "1");
    const { ejecutor, llamadas } = gitRegistrado();
    const r = handoff(m, ejecutor);
    expect(r.exitCode).toBe(0);
    for (const s of ENTREGADOS) {
      expect(existsSync(m.ruta(`ticket-${s}`))).toBe(false);
      expect(m.l.git("branch", "--list", `valmen/ticket-${s}`)).toBe("");
    }
    expect(r.stdout).toMatch(/Worktrees retirados: 3 \(\d+ bytes liberados\)/);
    expect(llamadas.some((a) => a[0] === "worktree" && a[1] === "remove")).toBe(true);
    for (const a of llamadas) {
      expect(a).not.toContain("--force");
      expect(a).not.toContain("-f");
      expect(a).not.toContain("-D");
    }
  });

  it("C7, C8, C9, C10: conserva el sucio, el de sesión viva, el sin entregar y el ajeno a la jornada, con su motivo", () => {
    const m = montar();
    const r = handoff(m);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toMatch(/worktrees\/ticket-sucio: se conserva \(árbol sucio\)/);
    expect(r.stdout).toMatch(/worktrees\/ticket-vivo: se conserva \(sesión viva\)/);
    expect(r.stdout).toMatch(/worktrees\/ticket-plan: se conserva \(ticket sin entregar\)/);
    expect(r.stdout).toMatch(/worktrees\/listo: se conserva \(fuera de la jornada\)/);
    for (const c of ["ticket-sucio", "ticket-vivo", "ticket-plan", "listo"])
      expect(existsSync(m.ruta(c))).toBe(true);
  });

  it("C12: sobre una raíz sin git cierra la jornada con 0 y avisa que no revisó los worktrees", () => {
    otro = crearEntornoOla();
    ticketEn(otro.root, "FEATURE-WT-SOLO-20261008", "awaiting_user_tests");
    crearJornada(otro, [enJornada("FEATURE-WT-SOLO-20261008", 1)], { journeyId: JOR });
    const r = journeyHandoffCommand(
      { id: JOR, project: "ola-lab" },
      { home: otro.home, root: otro.root, ahora: AHORA },
    );
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("No se revisaron los worktrees");
    expect(r.stdout).toContain(`Jornada ${JOR} cerrada`);
  });
});

describe("journey relevo --escribir retira los worktrees de la jornada (R-WT-002)", () => {
  it("C4, C5, C6, C8: retira los tres, dice cuántos y los bytes, no los lista como vivos y conserva la sesión viva", () => {
    const m = montar();
    const r = relevo(m);
    expect(r.exitCode).toBe(0);
    for (const s of ENTREGADOS) expect(existsSync(m.ruta(`ticket-${s}`))).toBe(false);
    expect(r.stdout).toMatch(/Worktrees retirados: 3 \(\d+ bytes liberados\)/);
    expect(r.stdout).toMatch(/worktrees\/ticket-vivo: se conserva \(sesión viva\)/);
    expect(existsSync(m.ruta("ticket-vivo"))).toBe(true);
    const t = tramo(m.l);
    expect(t.worktrees.map((w) => w.ticketId).sort()).toEqual(
      ["plan", "sucio", "vivo"].map(idDe).sort(),
    );
    expect(t.retiro?.retirados).toHaveLength(3);
  });

  it("C13: con git fallando escribe el tramo con el aviso del retiro", () => {
    const m = montar();
    const caido: EjecutorDeGit = () => ({ status: 1, stdout: "", stderr: "git caído" });
    const r = relevo(m, caido);
    expect(r.exitCode).toBe(0);
    expect(tramo(m.l).retiro?.aviso).toContain("No se revisaron los worktrees");
    for (const s of ENTREGADOS) expect(existsSync(m.ruta(`ticket-${s}`))).toBe(true);
  });
});

describe("la skill corrida-orquestada", () => {
  it("C19: su referencia de cierre instalada coincide con la del catálogo y dice que journey handoff retira los integrados", () => {
    const fuente = readFileSync("skills/corrida-orquestada/referencias/cierre.md", "utf8");
    const copia = readFileSync(
      ".valmen/skills/corrida-orquestada/referencias/cierre.md",
      "utf8",
    );
    expect(copia).toBe(fuente);
    expect(fuente).toMatch(/journey handoff[^]*retira los worktrees integrados/);
  });
});
