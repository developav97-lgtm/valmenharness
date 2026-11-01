/**
 * Una sola regla de dependencia cumplida (R-DEP-001, R-DEP-002).
 *
 * Una dependencia está cumplida cuando está entregada (`awaiting_user_tests`, `in_qa`,
 * `qa_approved` o `closed`) e integrada en la rama base. La leen igual la ola, la selección y la
 * delegación; y un dependiente no se cierra antes que su dependencia.
 *
 * Los registros son temporales y los repositorios git también: la rama `valmen/ticket-<slug>` de la
 * dependencia se crea de verdad, al día con `main` (integrada) o con un commit fuera de ella.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  calcularOlaDeJornada,
  createJourney,
  delegationProgress,
  grantDelegation,
  worktreeDelTicket,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { selectJourneyTickets } from "../packages/engine/src/journey-selection.js";
import { transition } from "../packages/engine/src/transition.js";
import { crearEntornoOla, ticketEn, type EntornoOla } from "./helpers/ola.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

/** La dependencia (rama `valmen/ticket-alfa`) y su dependiente. */
const A = "FEATURE-JOURNEY-ALFA-20261008";
const B = "FEATURE-JOURNEY-BETA-20261008";
const ENTREGADOS = ["awaiting_user_tests", "in_qa", "qa_approved", "closed"] as const;

let entorno: EntornoOla;

beforeEach(() => {
  entorno = crearEntornoOla();
  writeFileSync(
    join(entorno.root, ".valmen", "config.yaml"),
    "project-id: ola-lab\nexecution:\n  observation-sources:\n    - hermes\n  dispatch-executors:\n    - hermes\n",
  );
});
afterEach(() => entorno.limpiar());

const paths = (): RegistryPaths => ({ root: entorno.root, ticketsDir: "tickets" });

function git(cwd: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
}

/** Un repositorio en `main` con todo lo escrito hasta ahora. */
function iniciarRepo(): void {
  git(entorno.root, "init", "-q", "-b", "main");
  git(entorno.root, "config", "user.email", "t@t");
  git(entorno.root, "config", "user.name", "t");
  git(entorno.root, "add", "-A");
  git(entorno.root, "commit", "-q", "-m", "base");
}

/** La rama de la dependencia: al día con `main` o con un commit que `main` no tiene. */
function ramaDeA(estado: "integrada" | "sin-integrar"): void {
  const rama = worktreeDelTicket(entorno.root, A).rama;
  if (estado === "integrada") {
    git(entorno.root, "branch", rama);
    return;
  }
  git(entorno.root, "checkout", "-q", "-b", rama);
  git(entorno.root, "commit", "-q", "--allow-empty", "-m", "trabajo de la dependencia");
  git(entorno.root, "checkout", "-q", "main");
}

function grafo(dependiente: string, dependencia: string): void {
  mkdirSync(join(entorno.root, ".valmen", "features", "f"), { recursive: true });
  writeFileSync(
    join(entorno.root, ".valmen", "features", "f", "tickets.yaml"),
    `feature: f\ngenerated_by:\n  provider: codex\n  model: m\nsprints:\n  - id: S1\n    goal: g\n    tickets:\n      - id: ${dependiente}\n        title: t\n        depends_on:\n          - ${dependencia}\ncoverage:\n  - requirement: R-1\n    covered_by:\n      - ${dependiente}\n`,
    "utf8",
  );
}

/** A (dependencia) y B (dependiente, `approved`), con el grafo y la jornada `dia`. */
function escenario(estadoDeA: string): void {
  ticketEn(entorno.root, A, estadoDeA);
  ticketEn(entorno.root, B, "approved");
  grafo(B, A);
  const base = { start: { condition: "manual" as const }, authorizationIds: ["hermes"] };
  createJourney(entorno.project(), {
    revisionId: "rev-dia",
    journeyId: "dia",
    occurredAt: "2026-10-08T12:00:00.000Z",
    tickets: [
      { ticketId: A, order: 1, priority: 1, dependsOn: [], ...base },
      { ticketId: B, order: 2, priority: 2, dependsOn: [A], ...base },
    ],
  });
}

function ola(worktrees: { path: string; branch: string | null }[] = []) {
  return calcularOlaDeJornada({
    project: entorno.project(),
    journeyId: "dia",
    worktrees,
    ahora: () => new Date("2026-10-08T13:00:00.000Z"),
  });
}

const motivosDeB = () => {
  const resultado = selectJourneyTickets({
    project: entorno.project(),
    journeyId: "dia",
    at: "2026-10-08T13:00:00.000Z",
    executor: "hermes",
    availableSlots: 1,
  });
  return resultado.blocked.find((c) => c.ticketId === B)?.reasons ?? [];
};

/** Delegación por lista de tickets que no incluye a A: A queda fuera del alcance. */
function siguienteDeLaDelegacion(tickets: string[] = [B]) {
  const delegacion = grantDelegation({
    paths: paths(),
    tickets,
    quote: "Trabaja estos tickets según tu recomendación",
  });
  return delegationProgress(paths(), delegacion);
}

/** Cada lector contesta si ofrece a B para empezar. */
const LECTORES: readonly { nombre: string; ofreceB: () => boolean }[] = [
  { nombre: "ola", ofreceB: () => ola().listos.some((t) => t.ticketId === B) },
  {
    nombre: "selección",
    ofreceB: () =>
      selectJourneyTickets({
        project: entorno.project(),
        journeyId: "dia",
        at: "2026-10-08T13:00:00.000Z",
        executor: "hermes",
        availableSlots: 1,
      }).manualCandidate?.ticketId === B,
  },
  { nombre: "delegación", ofreceB: () => siguienteDeLaDelegacion().next?.id === B },
];

describe("lectores: una dependencia entregada e integrada cumple", () => {
  it("C1: la ola ofrece como listo a un dependiente cuya dependencia está en awaiting_user_tests con su rama integrada", () => {
    escenario("awaiting_user_tests");
    iniciarRepo();
    ramaDeA("integrada");
    expect(ola().listos.map((t) => t.ticketId)).toEqual([B]);
  });

  it("C2: la selección no bloquea con dependency a un dependiente cuya dependencia está en awaiting_user_tests con su rama integrada", () => {
    escenario("awaiting_user_tests");
    iniciarRepo();
    ramaDeA("integrada");
    expect(motivosDeB()).not.toContain("dependency");
    expect(LECTORES[1]?.ofreceB()).toBe(true);
  });

  it("C3: delegation next devuelve como siguiente a un dependiente cuya dependencia está en awaiting_user_tests con su rama integrada", () => {
    escenario("awaiting_user_tests");
    iniciarRepo();
    ramaDeA("integrada");
    expect(siguienteDeLaDelegacion().next?.id).toBe(B);
  });

  for (const lector of LECTORES) {
    for (const estado of ENTREGADOS) {
      it(`C4: ${lector.nombre} da por cumplida una dependencia integrada en ${estado}`, () => {
        escenario(estado);
        iniciarRepo();
        ramaDeA("integrada");
        expect(lector.ofreceB()).toBe(true);
      });
    }
  }
});

describe("lectores: una dependencia entregada sin integrar no cumple", () => {
  it("C5: la ola deja en espera con motivo dependencia a un dependiente cuya dependencia tiene commits fuera de la rama base", () => {
    escenario("awaiting_user_tests");
    iniciarRepo();
    ramaDeA("sin-integrar");
    const espera = ola().enEspera.find((e) => e.ticketId === B);
    expect(espera?.motivo).toBe("dependencia");
    expect(ola().listos).toEqual([]);
  });

  it("C6: el detalle de la espera dice que falta integrar la dependencia en la rama base", () => {
    escenario("awaiting_user_tests");
    iniciarRepo();
    ramaDeA("sin-integrar");
    const espera = ola().enEspera.find((e) => e.ticketId === B);
    expect(espera?.detalle).toContain(A);
    expect(espera?.detalle).toContain("falta integrar en main");
    expect(espera?.dependencias[0]).toMatchObject({ ticketId: A, falta: "integrar" });
  });

  it("C7: la ola dice que falta integrar una dependencia entregada solo en el registro de su worktree", () => {
    // El principal sigue en `intake`; el registro del worktree de A ya la tiene entregada.
    escenario("intake");
    const sugerido = worktreeDelTicket(entorno.root, A);
    writeFixtureTicket(sugerido.ruta, {
      id: A,
      workflowStatus: "awaiting_user_tests",
      type: "FEATURE",
      module: "JOURNEY",
    });
    const espera = ola([{ path: sugerido.ruta, branch: sugerido.rama }]).enEspera.find(
      (e) => e.ticketId === B,
    );
    expect(espera?.motivo).toBe("dependencia");
    expect(espera?.detalle).toContain("falta integrar en main");
    expect(espera?.dependencias[0]).toMatchObject({ ticketId: A, falta: "integrar" });
  });

  for (const lector of LECTORES) {
    it(`C8: ${lector.nombre} trata como no cumplida una dependencia entregada con commits fuera de la rama base`, () => {
      escenario("awaiting_user_tests");
      iniciarRepo();
      ramaDeA("sin-integrar");
      expect(lector.ofreceB()).toBe(false);
    });
  }

  it("C8: la selección bloquea con dependency y la delegación dice que falta integrar", () => {
    escenario("awaiting_user_tests");
    iniciarRepo();
    ramaDeA("sin-integrar");
    expect(motivosDeB()).toContain("dependency");
    const detenidos = siguienteDeLaDelegacion().stopped;
    expect(detenidos).toEqual([
      { id: B, reason: expect.stringContaining("entregado sin integrar en main") },
    ]);
  });
});

describe("delegación: el grafo y el alcance", () => {
  it("C9: delegation next detiene, en una delegación por lista de tickets, a un dependiente cuya dependencia del grafo está en intake", () => {
    escenario("intake");
    const progreso = siguienteDeLaDelegacion([A, B]);
    expect(progreso.next?.id).toBe(A);
    expect(progreso.stopped).toEqual([
      { id: B, reason: expect.stringContaining(`depende de ${A} (intake)`) },
    ]);
  });

  it("C10: delegation next detiene a un dependiente cuya dependencia está fuera del alcance sin entregar", () => {
    escenario("approved");
    const progreso = siguienteDeLaDelegacion([B]);
    expect(progreso.next).toBeNull();
    expect(progreso.stopped).toEqual([
      { id: B, reason: expect.stringContaining(`${A} (approved), que no está entregado`) },
    ]);
  });
});

describe("el cierre y sus dependencias", () => {
  const BASE = readFileSync(
    new URL("./fixtures/ticket-cerrado-con-criterios.md", import.meta.url),
    "utf8",
  );
  const DEPENDIENTE = "BUGFIX-GATE-CONTRADICCION-DESCRIPTIVA-20261005";
  const DEPENDENCIA = "FEATURE-JOURNEY-RAIZ-20261005";

  /** El ticket base devuelto a `qa_approved`, con un grafo que lo hace depender de otro. */
  function prepararCierre(): void {
    const carpeta = join(entorno.root, "tickets", "2026", DEPENDIENTE);
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(
      join(carpeta, "ticket.md"),
      BASE.replace(/^workflow_status: closed/m, "workflow_status: qa_approved"),
      "utf8",
    );
    grafo(DEPENDIENTE, DEPENDENCIA);
  }

  const cerrar = () =>
    transition({
      paths: paths(),
      ticketId: DEPENDIENTE,
      entity: "ticket",
      to: "closed",
    });

  it("C11: la transición a closed de un ticket en qa_approved se rechaza si una dependencia del grafo está en awaiting_user_tests", () => {
    prepararCierre();
    ticketEn(entorno.root, DEPENDENCIA, "awaiting_user_tests");
    expect(cerrar).toThrow(/closed requiere que sus dependencias estén cerradas/);
  });

  it("C12: el mensaje del rechazo del cierre nombra la dependencia con su estado", () => {
    prepararCierre();
    ticketEn(entorno.root, DEPENDENCIA, "awaiting_user_tests");
    expect(cerrar).toThrow(`${DEPENDENCIA} (awaiting_user_tests)`);
  });

  it("C13: la transición a closed se rechaza si una dependencia del grafo no existe en el registro", () => {
    prepararCierre();
    expect(cerrar).toThrow(`${DEPENDENCIA} (ausente)`);
  });

  it("C14: la transición a closed se acepta cuando todas las dependencias del grafo están closed", () => {
    prepararCierre();
    ticketEn(entorno.root, DEPENDENCIA, "closed");
    expect(() => cerrar()).not.toThrow();
  });
});
