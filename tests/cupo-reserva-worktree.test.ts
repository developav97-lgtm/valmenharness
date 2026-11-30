/**
 * Reservas de intento `worktree` muertas: se liberan solas al reconciliar, al crear un worktree y
 * al pedir la ola (BUGFIX-ENGINE-CUPO-RESERVA-WORKTREE-20261129, R-CUPO-001 a R-CUPO-003).
 * Todo corre con un HOME temporal: nunca toca ~/.valmen/machine-capacity.json real.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { journeyNextCommand } from "../packages/cli/src/commands.js";
import { journeyWorktreeCommand } from "../packages/cli/src/worktree.js";
import {
  defaultPaths,
  machineCapacityPath,
  reconcileMachineCapacity,
  resolveAuthorizedProject,
} from "../packages/engine/src/index.js";
import {
  type EntornoOla,
  crearEntornoOla,
  crearJornada,
  enJornada,
  ticketEn,
} from "./helpers/ola.js";
import {
  type Laboratorio,
  PROYECTO,
  TICKET_A,
  crearLaboratorio,
  procesoSimulado,
} from "./helpers/worktree-lab.js";

let lab: Laboratorio | undefined;
let ola: EntornoOla | undefined;
afterEach(() => {
  lab?.limpiar();
  ola?.limpiar();
  lab = undefined;
  ola = undefined;
});

const MUERTO = () => false;
const VIVO = () => true;

/** Un pid que ya no existe: el de un hijo que terminó. */
function pidMuerto(): number {
  return spawnSync("true").pid;
}

interface Reserva {
  readonly projectId: string;
  readonly ticketId: string;
  readonly executionId: string;
  readonly attemptId: string;
  readonly pid?: number;
}

/** Escribe el estado de capacidad de la máquina en el HOME temporal. */
function escribirReservas(home: string, machineId: string, reservas: readonly Reserva[]) {
  writeFileSync(
    machineCapacityPath(home),
    `${JSON.stringify({ schemaVersion: "1", machineId, reservations: reservas.map((r) => ({ machineId, ...r })) }, null, 2)}\n`,
  );
}

const reservasEnDisco = (home: string): Reserva[] =>
  (
    JSON.parse(readFileSync(machineCapacityPath(home), "utf8")) as {
      reservations: Reserva[];
    }
  ).reservations;

const deWorktree = (ticketId: string, pid?: number): Reserva => ({
  projectId: PROYECTO,
  ticketId,
  executionId: `worktree-${ticketId.split("-").slice(2, -1).join("-").toLowerCase()}`,
  attemptId: "worktree",
  ...(pid === undefined ? {} : { pid }),
});

const MUERTA_1 = "FEATURE-WT-FANTASMA1-20261008";
const MUERTA_2 = "FEATURE-WT-FANTASMA2-20261008";

describe("la reconciliación de reservas de worktree", () => {
  it("libera una reserva cuyo worktree inexistente no tiene proceso vivo (C1)", () => {
    lab = crearLaboratorio();
    escribirReservas(lab.home, "wt", [deWorktree(MUERTA_1, pidMuerto())]);
    const r = reconcileMachineCapacity({ home: lab.home, procesoVivo: MUERTO });
    expect(r.recovered.map((x) => x.ticketId)).toEqual([MUERTA_1]);
    expect(r.motivos.join("\n")).toContain("worktree inexistente");
    expect(reservasEnDisco(lab.home)).toEqual([]);
    expect(r.availableSlots).toBe(2);
  });

  it("libera también la reserva sin pid registrado cuando el worktree inexistente no está (C1)", () => {
    lab = crearLaboratorio();
    escribirReservas(lab.home, "wt", [deWorktree(MUERTA_1)]);
    const r = reconcileMachineCapacity({ home: lab.home, procesoVivo: VIVO });
    expect(r.recovered).toHaveLength(1);
    expect(r.motivos.join("\n")).toContain("worktree inexistente");
  });

  it("conserva la reserva de un worktree vivo: la carpeta existe aunque el pid esté muerto (C2)", () => {
    lab = crearLaboratorio();
    mkdirSync(join(lab.root, ".claude/worktrees/ticket-fantasma1"), { recursive: true });
    escribirReservas(lab.home, "wt", [deWorktree(MUERTA_1, pidMuerto())]);
    const r = reconcileMachineCapacity({ home: lab.home, procesoVivo: MUERTO });
    expect(r.recovered).toEqual([]);
    expect(r.motivos).toEqual([]);
    expect(reservasEnDisco(lab.home)).toHaveLength(1);
  });

  it("conserva la reserva sin carpeta cuyo pid sigue vivo: la creación en curso (C3)", () => {
    lab = crearLaboratorio();
    escribirReservas(lab.home, "wt", [deWorktree(MUERTA_1, process.pid)]);
    const r = reconcileMachineCapacity({ home: lab.home, procesoVivo: VIVO });
    expect(r.recovered).toEqual([]);
    expect(reservasEnDisco(lab.home)).toHaveLength(1);
  });

  it("no toca las reservas de otro intento aunque no tengan actividad (C8)", () => {
    lab = crearLaboratorio();
    escribirReservas(lab.home, "wt", [
      { ...deWorktree(MUERTA_1, pidMuerto()), attemptId: "intento-1" },
    ]);
    const r = reconcileMachineCapacity({ home: lab.home, procesoVivo: MUERTO });
    expect(r.recovered).toEqual([]);
    expect(reservasEnDisco(lab.home)).toHaveLength(1);
  });
});

describe("journey worktree create", () => {
  it("libera las reservas muertas al crear, crea con el tope lleno y dice cuántas liberó (C4)", () => {
    lab = crearLaboratorio({ capacidad: 2 });
    escribirReservas(lab.home, "wt", [
      deWorktree(MUERTA_1, pidMuerto()),
      deWorktree(MUERTA_2, pidMuerto()),
    ]);
    const r = journeyWorktreeCommand(
      defaultPaths(lab.root),
      ["create"],
      { id: TICKET_A },
      { home: lab.home, proceso: procesoSimulado().ejecutor, procesoVivo: MUERTO },
    );
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("Reservas muertas liberadas: 2");
    expect(r.stdout).toContain("Cupo de la máquina: reservado");
    expect(reservasEnDisco(lab.home).map((x) => x.ticketId)).toEqual([TICKET_A]);
  });

  it("sin reservas muertas no imprime la línea de liberadas (C4)", () => {
    lab = crearLaboratorio({ capacidad: 2 });
    const r = journeyWorktreeCommand(
      defaultPaths(lab.root),
      ["create"],
      { id: TICKET_A },
      { home: lab.home, proceso: procesoSimulado().ejecutor },
    );
    expect(r.exitCode).toBe(0);
    expect(r.stdout).not.toContain("liberadas");
  });

  it("un error al consultar el proceso conserva la reserva y el worktree se crea igual (C7)", () => {
    lab = crearLaboratorio({ capacidad: 2 });
    escribirReservas(lab.home, "wt", [deWorktree(MUERTA_1, pidMuerto())]);
    const r = journeyWorktreeCommand(
      defaultPaths(lab.root),
      ["create"],
      { id: TICKET_A },
      {
        home: lab.home,
        proceso: procesoSimulado().ejecutor,
        procesoVivo: () => {
          throw new Error("sin permiso para consultar procesos");
        },
      },
    );
    expect(r.exitCode).toBe(0);
    expect(r.stdout).not.toContain("liberadas");
    expect(reservasEnDisco(lab.home)).toHaveLength(2);
  });

  it("con el tope lleno de reservas vivas sigue fallando por falta de cupo (C7)", () => {
    lab = crearLaboratorio({ capacidad: 1 });
    mkdirSync(join(lab.root, ".claude/worktrees/ticket-fantasma1"), { recursive: true });
    escribirReservas(lab.home, "wt", [deWorktree(MUERTA_1, pidMuerto())]);
    const r = journeyWorktreeCommand(
      defaultPaths(lab.root),
      ["create"],
      { id: TICKET_A },
      { home: lab.home, proceso: procesoSimulado().ejecutor, procesoVivo: MUERTO },
    );
    expect(r.exitCode).toBe(3);
    expect(r.stderr).toContain("no tiene cupo");
  });
});

describe("journey next --wave con reservas muertas", () => {
  const AA = "FEATURE-JOURNEY-ALFA-20261008";
  const BB = "FEATURE-JOURNEY-BETA-20261008";
  const AHORA = () => new Date("2026-10-08T13:00:00.000Z");

  function armarOla(): EntornoOla {
    const entorno = crearEntornoOla();
    writeFileSync(
      join(entorno.home, ".valmen", "bindings.local.yaml"),
      `schema-version: 1\nmachine-id: qa\nmanaged-execution-capacity: 2\nprojects:\n  ola-lab:\n    root: ${entorno.root}\n`,
    );
    ticketEn(entorno.root, AA, "approved");
    ticketEn(entorno.root, BB, "approved");
    crearJornada(entorno, [enJornada(AA, 1), enJornada(BB, 2)]);
    return entorno;
  }
  const dePrueba = (ticketId: string, pid: number): Reserva => ({
    projectId: "ola-lab",
    ticketId,
    executionId: `worktree-${ticketId.split("-")[2]?.toLowerCase()}`,
    attemptId: "worktree",
    pid,
  });

  it("libera dos reservas de worktrees inexistentes con tope 2, lista dos tickets y lo dice en la ola (C5)", () => {
    ola = armarOla();
    escribirReservas(ola.home, "qa", [
      dePrueba("FEATURE-JOURNEY-NADA1-20261008", pidMuerto()),
      dePrueba("FEATURE-JOURNEY-NADA2-20261008", pidMuerto()),
    ]);
    const r = journeyNextCommand(
      { project: "ola-lab", wave: true },
      { home: ola.home, ahora: AHORA, memoriaTotal: 16 * 1024 ** 3 },
    );
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("Reservas de worktree liberadas: 2");
    expect(r.stdout).toContain(`${AA} [approved]`);
    expect(r.stdout).toContain(`${BB} [approved]`);
    expect(reservasEnDisco(ola.home)).toEqual([]);
    expect(
      resolveAuthorizedProject({ projectId: "ola-lab", home: ola.home }).machineId,
    ).toBe("qa");
  });

  it("sin reservas muertas la ola no lleva la línea de liberadas (C6)", () => {
    ola = armarOla();
    const r = journeyNextCommand(
      { project: "ola-lab", wave: true },
      { home: ola.home, ahora: AHORA, memoriaTotal: 16 * 1024 ** 3 },
    );
    expect(r.exitCode).toBe(0);
    expect(r.stdout).not.toContain("liberadas");
  });
});
