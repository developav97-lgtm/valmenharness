/**
 * Integrar con `--aprueba-config`: una persona aprueba que la rama cambie `.valmen/config.yaml` o
 * `.valmen/routing.yaml`. Nada más se abre: credenciales, `.valmen/delegations/` y las rutas fuera
 * del proyecto se rechazan con o sin la opción, y una sesión desatendida no puede usarla.
 * Laboratorios git en carpetas temporales; nunca toca el repositorio real.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { run } from "../packages/cli/src/main.js";
import { journeyWorktreeCommand } from "../packages/cli/src/worktree.js";
import {
  crearWorktree,
  defaultPaths,
  findAllTickets,
  indexPath,
  integrarWorktree,
  nombresDeWorktree,
  renderIndex,
} from "../packages/engine/src/index.js";
import {
  type Laboratorio,
  TICKET_A,
  crearLaboratorio,
  procesoSimulado,
} from "./helpers/worktree-lab.js";

let lab: Laboratorio | undefined;
afterEach(() => lab?.limpiar());

const { carpeta: CARPETA } = nombresDeWorktree(TICKET_A);
const CONFIG = ".valmen/config.yaml";
const ROUTING = ".valmen/routing.yaml";
const APRUEBA = { actor: "juan", quote: "apruebo el cambio de config" } as const;
const ATENDIDA = {} as const;

interface Entorno {
  readonly lab: Laboratorio;
  readonly wt: string;
  integrar(extra?: Record<string, unknown>): ReturnType<typeof integrarWorktree>;
  commitEnRama(ruta: string, contenido: string): void;
  commitEnMain(ruta: string, contenido: string): void;
  ticket(): string;
}

function preparar(): Entorno {
  lab = crearLaboratorio();
  const l = lab;
  const paths = defaultPaths(l.root);
  mkdirSync(join(l.root, ".valmen", "executions"), { recursive: true });
  writeFileSync(indexPath(paths), renderIndex(paths, findAllTickets(paths)));
  l.git("add", "-A");
  l.git("commit", "-q", "-m", "registro e índice");
  crearWorktree({ paths, ticketId: TICKET_A, home: l.home, proceso: procesoSimulado().ejecutor });
  const wt = join(l.root, CARPETA);
  const escribir = (base: string, ruta: string, contenido: string): void => {
    mkdirSync(join(base, ruta, ".."), { recursive: true });
    writeFileSync(join(base, ruta), contenido);
  };
  return {
    lab: l,
    wt,
    integrar: (extra = {}) =>
      integrarWorktree({
        paths,
        ticketId: TICKET_A,
        home: l.home,
        proceso: procesoSimulado().ejecutor,
        env: ATENDIDA,
        apruebaConfig: APRUEBA,
        ...extra,
      } as Parameters<typeof integrarWorktree>[0]),
    commitEnRama: (ruta, contenido) => {
      escribir(wt, ruta, contenido);
      l.gitEn(wt, "add", "-A");
      l.gitEn(wt, "commit", "-q", "-m", `rama: ${ruta}`);
    },
    commitEnMain: (ruta, contenido) => {
      escribir(l.root, ruta, contenido);
      l.git("add", "-A");
      l.git("commit", "-q", "-m", `main: ${ruta}`);
    },
    ticket: () =>
      readFileSync(
        join(l.root, "tickets", TICKET_A.slice(-8, -4), TICKET_A, "ticket.md"),
        "utf8",
      ),
  };
}

const cuerpo = (l: Laboratorio): string => l.git("log", "-1", "--format=%B");

function rechazado(e: Entorno, patron: RegExp, extra?: Record<string, unknown>): void {
  const antes = e.lab.git("rev-parse", "HEAD");
  expect(() => e.integrar(extra)).toThrow(patron);
  expect(e.lab.git("rev-parse", "HEAD")).toBe(antes);
}

describe("integrar con --aprueba-config: el motor", () => {
  it("C1: integra .valmen/config.yaml con la opción", () => {
    const e = preparar();
    e.commitEnRama(CONFIG, "project-id: wt-lab\ntest-timeout: 60\n");
    const r = e.integrar();
    expect(r.modo).toBe("avance-directo");
    expect(readFileSync(join(e.lab.root, CONFIG), "utf8")).toContain("test-timeout: 60");
  });

  it("C2: integra .valmen/routing.yaml con la opción", () => {
    const e = preparar();
    e.commitEnRama(ROUTING, "x: 1\n");
    e.integrar();
    expect(readFileSync(join(e.lab.root, ROUTING), "utf8")).toBe("x: 1\n");
  });

  it("C3: sin la opción config.yaml se sigue rechazando", () => {
    const e = preparar();
    e.commitEnRama(CONFIG, "project-id: wt-lab\nx: 1\n");
    rechazado(e, /cambia archivos que no se integran: .*\.valmen\/config\.yaml/, {
      apruebaConfig: undefined,
    });
  });

  it("C4: con la opción se rechaza un .env y la rama base no se mueve", () => {
    const e = preparar();
    e.commitEnRama(CONFIG, "project-id: wt-lab\nx: 1\n");
    e.commitEnRama(".env", "A=1\n");
    rechazado(e, /cambia archivos que no se integran: .*\.env/);
  });

  it("C5: con la opción se rechaza .valmen/delegations/", () => {
    const e = preparar();
    e.commitEnRama(".valmen/delegations/x.json", "{}\n");
    rechazado(e, /cambia archivos que no se integran: .*\.valmen\/delegations\/x\.json/);
  });

  it("C6: con la opción se rechaza un .pem", () => {
    const e = preparar();
    e.commitEnRama("claves/servidor.pem", "x\n");
    rechazado(e, /cambia archivos que no se integran: .*servidor\.pem/);
  });

  it("C7: una sesión desatendida no puede usarla y falla antes de leer la rama", () => {
    const e = preparar();
    e.commitEnRama(CONFIG, "project-id: wt-lab\nx: 1\n");
    rechazado(e, /sesión desatendida/, { env: { VALMEN_UNATTENDED: "1" } });
  });

  it("C8: el evento config-approved del ticket lleva actor y frase", () => {
    const e = preparar();
    e.commitEnRama(CONFIG, "project-id: wt-lab\nx: 1\n");
    const r = e.integrar() as unknown as { configAprobada: { actor: string } | null };
    expect(r.configAprobada?.actor).toBe("juan");
    const t = e.ticket();
    expect(t).toContain("config-approved");
    expect(t).toContain("apruebo el cambio de config");
    expect(t).toContain("juan");
  });

  it("C9: el commit de merge cita actor y frase", () => {
    const e = preparar();
    e.commitEnRama(CONFIG, "project-id: wt-lab\nx: 1\n");
    e.commitEnMain("otro.txt", "o\n");
    expect(e.integrar().modo).toBe("merge");
    expect(cuerpo(e.lab)).toContain("Configuración aprobada por juan: «apruebo el cambio de config»");
    expect(cuerpo(e.lab)).toContain(CONFIG);
  });

  it("C10: en avance directo, el commit siguiente cita actor y frase", () => {
    const e = preparar();
    e.commitEnRama(CONFIG, "project-id: wt-lab\nx: 1\n");
    expect(e.integrar().modo).toBe("avance-directo");
    expect(cuerpo(e.lab)).toContain("Configuración aprobada por juan: «apruebo el cambio de config»");
  });

  it("C11: un secreto en config.yaml de la rama rechaza sin mover la rama base", () => {
    const e = preparar();
    e.commitEnRama(CONFIG, `project-id: wt-lab\nclave: ${"sk-"}abcdefghijklmnopqrstuvwx\n`);
    rechazado(e, /secreto|hallazgo/i);
  });

  it("C12: sin archivos exentos integra con el aviso y sin evento", () => {
    const e = preparar();
    e.commitEnRama("codigo/a.txt", "a\n");
    const r = e.integrar();
    expect(r.avisos.join("\n")).toContain("--aprueba-config no se usó");
    expect(e.ticket()).not.toContain("config-approved");
    expect(cuerpo(e.lab)).not.toContain("Configuración aprobada");
  });
});

describe("integrar con --aprueba-config: el CLI", () => {
  const sinRepo = defaultPaths("/no/existe");
  const cli = (flags: Record<string, string | true>) =>
    journeyWorktreeCommand(sinRepo, ["integrate"], { id: TICKET_A, ...flags });

  it("C13: --actor o --quote sin --aprueba-config sale con 2", () => {
    expect(cli({ actor: "juan" }).exitCode).toBe(2);
    expect(cli({ quote: "frase" }).exitCode).toBe(2);
    for (const sub of ["create", "remove"]) {
      const r = journeyWorktreeCommand(sinRepo, [sub], {
        id: TICKET_A,
        "aprueba-config": true,
        actor: "juan",
        quote: "frase",
      });
      expect(r.exitCode).toBe(2);
    }
  });

  it("C14: --aprueba-config sin --actor o sin --quote (o vacíos) sale con 2", () => {
    expect(cli({ "aprueba-config": true, actor: "juan" }).exitCode).toBe(2);
    expect(cli({ "aprueba-config": true, quote: "frase" }).exitCode).toBe(2);
    expect(cli({ "aprueba-config": true, actor: " ", quote: "frase" }).exitCode).toBe(2);
    expect(cli({ "aprueba-config": true, actor: "juan", quote: " " }).exitCode).toBe(2);
  });

  it("C15: parseArgs acepta las tres banderas en journey worktree integrate", async () => {
    // Con las tres banderas válidas el rechazo ya no es de entrada (2) sino del motor (3).
    const codigo = await run([
      "journey", "worktree", "integrate", "--id", TICKET_A,
      "--aprueba-config", "--actor", "juan", "--quote", "frase", "--root", "/no/existe",
    ]);
    expect(codigo).toBe(3);
  });
});
