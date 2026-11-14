/**
 * La delegación sigue con dependencias integradas y reporta lo que queda
 * (FEATURE-ENGINE-DELEGACION-DEPENDENCIA-INTEGRADA-20261113).
 *
 * R-ESP-001: un dependiente cuya dependencia está entregada e integrada llega a `qa_approved`
 * y espera ahí a que la dependencia cierre, sin altos para la persona. R-MED-003: `delegation
 * finish` informa los worktrees y las reservas de cupo que quedan, sin borrar nada.
 *
 * Todo corre sobre repositorios git temporales (`crearLaboratorio`): nunca se toca este repo.
 */
import { execFileSync } from "node:child_process";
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

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  type DelegationDeps,
  REAL_GIT,
  closeDelegated,
  runDelegation,
  statusDelegated,
} from "../packages/cli/src/delegation.js";
import {
  delegationEvents,
  delegationProgress,
  grantDelegation,
  readMachineCapacity,
  resolveAuthorizedProject,
  worktreeDelTicket,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { recordHumanDecision } from "../packages/server/src/gates.js";
import { ticketEn } from "./helpers/ola.js";
import { type Laboratorio, PROYECTO, crearLaboratorio } from "./helpers/worktree-lab.js";

/** A es la dependencia (rama `valmen/ticket-uno`); B, el dependiente, parte de `qa_approved`. */
const A = "FEATURE-JOURNEY-UNO-20261008";
const B = "BUGFIX-GATE-CONTRADICCION-DESCRIPTIVA-20261005";
const PALABRAS = "Corre la feature completa y decide tú según tu recomendación";
const BASE = readFileSync(
  new URL("./fixtures/ticket-cerrado-con-criterios.md", import.meta.url),
  "utf8",
);

let lab: Laboratorio;
let ajenos: string[] = [];
const paths = (): RegistryPaths => ({ root: lab.root, ticketsDir: "tickets" });

beforeEach(() => {
  lab = crearLaboratorio();
  ajenos = [];
  mkdirSync(join(lab.root, ".valmen", "features", "f"), { recursive: true });
  writeFileSync(
    join(lab.root, ".valmen", "features", "f", "tickets.yaml"),
    `feature: f\ngenerated_by:\n  provider: codex\n  model: m\nsprints:\n  - id: S1\n    goal: g\n    tickets:\n      - id: ${A}\n        title: t\n        depends_on: []\n      - id: ${B}\n        title: t\n        depends_on:\n          - ${A}\ncoverage:\n  - requirement: R-1\n    covered_by:\n      - ${A}\n      - ${B}\n`,
    "utf8",
  );
});
afterEach(() => {
  lab.limpiar();
  for (const d of ajenos) rmSync(d, { recursive: true, force: true });
});

/** B, el dependiente, en el estado pedido (el fixture cerrado devuelto a ese estado). */
function dependienteEn(estado: string): void {
  const carpeta = join(lab.root, "tickets", "2026", B);
  mkdirSync(carpeta, { recursive: true });
  writeFileSync(
    join(carpeta, "ticket.md"),
    BASE.replace(/^workflow_status: closed/m, `workflow_status: ${estado}`),
    "utf8",
  );
}

const estadoDeB = (): string =>
  /^workflow_status: (\S+)/m.exec(
    readFileSync(join(lab.root, "tickets", "2026", B, "ticket.md"), "utf8"),
  )?.[1] ?? "";

/** La rama de A: al día con `main` (integrada) o con un commit que `main` no tiene. */
function ramaDeA(estado: "integrada" | "sin-integrar"): void {
  const rama = worktreeDelTicket(lab.root, A).rama;
  if (estado === "integrada") {
    lab.git("branch", rama);
    return;
  }
  lab.git("checkout", "-q", "-b", rama);
  lab.git("commit", "-q", "--allow-empty", "-m", "trabajo de la dependencia");
  lab.git("checkout", "-q", "main");
}

function delegar() {
  return grantDelegation({ paths: paths(), feature: "f", quote: PALABRAS, actor: "Juan" });
}

function deps(): DelegationDeps {
  return {
    runGate: async () => {
      throw new Error("el cierre de un qa_approved no corre compuertas");
    },
    decide: recordHumanDecision,
    home: lab.home,
    ...REAL_GIT,
  };
}

const CIERRE = {
  environment: "local",
  tests: "npx vitest run: en verde",
  testsPassed: true,
  technicalSummary: "Cambio técnico.",
  functionalSummary: "Cambio funcional.",
  releaseImpact: "unreleased: sin migración.",
  visual: false,
  files: [] as string[],
  poConfirmation: undefined,
  usageSource: undefined,
  confidence: undefined,
  model: undefined,
  notes: undefined,
};

const cerrarB = (d = delegar()) => closeDelegated(paths(), d, B, CIERRE, deps());

/** Cierra B con A entregada (`awaiting_user_tests`) y su rama integrada. */
async function cierreConIntegrada() {
  ticketEn(lab.root, A, "awaiting_user_tests");
  dependienteEn("qa_approved");
  ramaDeA("integrada");
  const d = delegar();
  return { d, r: await cerrarB(d) };
}

describe("R-ESP-001: el cierre con la dependencia entregada e integrada", () => {
  it("C1: delegation close de un dependiente cuya dependencia está en awaiting_user_tests con su rama integrada sale con código 0", async () => {
    const { r } = await cierreConIntegrada();
    expect(r.exitCode, r.stderr).toBe(0);
  });

  it("C2: ese cierre deja al dependiente en qa_approved", async () => {
    await cierreConIntegrada();
    expect(estadoDeB()).toBe("qa_approved");
  });

  it("C3: ese cierre anexa a la delegación un evento note que nombra la dependencia", async () => {
    const { d } = await cierreConIntegrada();
    const notas = delegationEvents(lab.root, d.id).filter((e) => e.kind === "note");
    expect(notas).toHaveLength(1);
    expect(notas[0]?.detail).toContain(A);
    expect(notas[0]?.detail).toContain("qa_approved");
  });

  it("C4: ese cierre no anexa ningún evento stop", async () => {
    const { d } = await cierreConIntegrada();
    expect(delegationEvents(lab.root, d.id).filter((e) => e.kind === "stop")).toEqual([]);
  });

  it("C5: con la dependencia entregada con commits fuera de la rama base, el stop del cierre dice «entregado sin integrar»", async () => {
    ticketEn(lab.root, A, "awaiting_user_tests");
    dependienteEn("qa_approved");
    ramaDeA("sin-integrar");
    const d = delegar();
    const r = await cerrarB(d);
    expect(r.exitCode).toBe(3);
    const paradas = delegationEvents(lab.root, d.id).filter((e) => e.kind === "stop");
    expect(paradas).toHaveLength(1);
    expect(paradas[0]?.detail).toContain("entregado sin integrar");
  });

  it("C6: con la dependencia en in_progress, el stop del cierre dice «que no está entregado»", async () => {
    ticketEn(lab.root, A, "in_progress");
    dependienteEn("qa_approved");
    const d = delegar();
    const r = await cerrarB(d);
    expect(r.exitCode).toBe(3);
    const paradas = delegationEvents(lab.root, d.id).filter((e) => e.kind === "stop");
    expect(paradas).toHaveLength(1);
    expect(paradas[0]?.detail).toContain("que no está entregado");
  });
});

describe("R-ESP-001: la espera del dependiente en qa_approved", () => {
  it("C7: delegation next no devuelve como siguiente a un dependiente en qa_approved cuya dependencia no está closed", () => {
    ticketEn(lab.root, A, "awaiting_user_tests");
    dependienteEn("qa_approved");
    ramaDeA("integrada");
    const p = delegationProgress(paths(), delegar());
    expect(p.next?.id).not.toBe(B);
    expect(p.waitingDependencies).toEqual([{ id: B, dependsOn: [A] }]);
    expect(p.done).toBe(true);
  });

  it("C8: delegation status muestra al dependiente en qa_approved bajo «Esperan su dependencia» con la dependencia nombrada", () => {
    ticketEn(lab.root, A, "awaiting_user_tests");
    dependienteEn("qa_approved");
    ramaDeA("integrada");
    const r = statusDelegated(paths(), delegar(), false);
    expect(r.stdout).toContain(`Esperan su dependencia (1): ${B} (espera ${A})`);
  });

  it("C9: con la dependencia closed, delegation next devuelve al dependiente en qa_approved", () => {
    ticketEn(lab.root, A, "closed");
    dependienteEn("qa_approved");
    ramaDeA("integrada");
    const p = delegationProgress(paths(), delegar());
    expect(p.next).toEqual({ id: B, state: "qa_approved" });
    expect(p.waitingDependencies).toEqual([]);
  });

  it("C10: delegation close de un dependiente en qa_approved con su dependencia closed lo deja en closed", async () => {
    ticketEn(lab.root, A, "closed");
    dependienteEn("qa_approved");
    ramaDeA("integrada");
    const r = await cerrarB();
    expect(r.exitCode, r.stderr).toBe(0);
    expect(estadoDeB()).toBe("closed");
  });
});

/** Un worktree de A bajo `.claude/worktrees/ticket-uno`, integrado y limpio. */
function worktreeDeA(): string {
  const { ruta, rama } = worktreeDelTicket(lab.root, A);
  lab.git("worktree", "add", "-q", "-b", rama, ruta, "main");
  return ruta;
}

/** Una reserva de cupo de `worktree` del ticket A, con un PID que no existe. */
function reservaDeA(pid: number): void {
  writeFileSync(
    join(lab.home, ".valmen", "machine-capacity.json"),
    `${JSON.stringify(
      {
        schemaVersion: "1",
        machineId: "wt",
        reservations: [
          {
            machineId: "wt",
            projectId: PROYECTO,
            ticketId: A,
            executionId: "worktree-uno",
            attemptId: "worktree",
            pid,
          },
        ],
      },
      null,
      2,
    )}\n`,
    { mode: 0o600 },
  );
}
const PID_MUERTO = 2147483646;
const reservas = () =>
  readMachineCapacity({
    home: lab.home,
    project: resolveAuthorizedProject({ projectId: PROYECTO, home: lab.home }),
  }).reservations;

async function terminar(): Promise<{ exitCode: number; stdout: string }> {
  delegar();
  return runDelegation(paths(), ["finish"], {}, deps());
}

describe("R-MED-003: delegation finish informa worktrees y reservas", () => {
  it("C11: la salida de delegation finish nombra cada worktree de .claude/worktrees/ con su tamaño", async () => {
    worktreeDeA();
    const r = await terminar();
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("Worktrees (1)");
    expect(r.stdout).toMatch(/\.claude\/worktrees\/ticket-uno — \d+(\.\d+)? (B|KB|MB)/);
  });

  it("C12: la salida de delegation finish marca con «cambios sin commitear» al worktree que tiene un archivo sin commitear", async () => {
    const ruta = worktreeDeA();
    writeFileSync(join(ruta, "pendiente.txt"), "x\n");
    const r = await terminar();
    expect(r.stdout).toContain("cambios sin commitear");
  });

  it("C13: la salida de delegation finish da el comando valmen cleanup", async () => {
    worktreeDeA();
    const r = await terminar();
    expect(r.stdout).toContain("`valmen cleanup`");
    expect(r.stdout).toContain("`valmen cleanup --confirm`");
  });

  it("C14: después de delegation finish cada carpeta de worktree sigue en disco", async () => {
    const ruta = worktreeDeA();
    await terminar();
    expect(existsSync(ruta)).toBe(true);
  });

  it("C15: delegation finish libera la reserva de worktree cuyo proceso no existe cuando su carpeta ya no está", async () => {
    reservaDeA(PID_MUERTO);
    const r = await terminar();
    expect(r.exitCode).toBe(0);
    expect(reservas()).toHaveLength(0);
    expect(r.stdout).toContain("liberada");
  });

  it("C16: delegation finish conserva la reserva de worktree cuya carpeta sigue en disco", async () => {
    worktreeDeA();
    reservaDeA(PID_MUERTO);
    const r = await terminar();
    expect(reservas()).toHaveLength(1);
    expect(r.stdout).toContain("se conserva");
  });

  it("C17: la salida de delegation finish nombra el ticket de cada reserva de cupo del proyecto", async () => {
    worktreeDeA();
    reservaDeA(PID_MUERTO);
    const r = await terminar();
    expect(r.stdout).toContain("Reservas de cupo (1)");
    expect(r.stdout).toContain(A);
  });

  it("C18: delegation finish en un registro sin repositorio git sale con código 0", async () => {
    const raiz = mkdtempSync(join(tmpdir(), "valmen-sin-git-"));
    ajenos.push(raiz);
    mkdirSync(join(raiz, ".valmen", "features", "f"), { recursive: true });
    writeFileSync(
      join(raiz, ".valmen", "features", "f", "tickets.yaml"),
      `feature: f\ngenerated_by:\n  provider: codex\n  model: m\nsprints:\n  - id: S1\n    goal: g\n    tickets:\n      - id: ${A}\n        title: t\n        depends_on: []\ncoverage:\n  - requirement: R-1\n    covered_by:\n      - ${A}\n`,
      "utf8",
    );
    const p: RegistryPaths = { root: raiz, ticketsDir: "tickets" };
    grantDelegation({ paths: p, feature: "f", quote: PALABRAS, actor: "Juan" });
    const r = await runDelegation(p, ["finish"], {}, { ...deps(), home: lab.home });
    expect(r.exitCode, r.stderr).toBe(0);
    expect(r.stdout).toContain("terminada");
  });
});

// C19 y C20 son de regresión y compilación: los comandos de sus criterios corren las pruebas
// existentes y `tsc`, sin una prueba nueva aquí.
void execFileSync;
