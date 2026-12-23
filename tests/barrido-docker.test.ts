/**
 * FEATURE-ENGINE-BARRIDO-DOCKER-AL-INTEGRAR-20261223 (R-DOC-001…R-DOC-005): después de integrar,
 * el barrido quita los restos de Docker de los worktrees quitados con una lista cerrada, sin tocar
 * volúmenes ni contenedores ajenos, y nunca cambia la salida 0 de la integración. Docker es falso.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { journeyWorktreeCommand } from "../packages/cli/src/worktree.js";
import {
  type EjecutorDeDocker,
  comandoDockerPermitido,
  defaultPaths,
} from "../packages/engine/src/index.js";
import {
  type Laboratorio,
  TICKET_A,
  crearLaboratorio,
  procesoSimulado,
} from "./helpers/worktree-lab.js";

let lab: Laboratorio | undefined;
afterEach(() => lab?.limpiar());

interface Contenedor {
  readonly id: string;
  readonly nombre: string;
  readonly proyecto: string;
  readonly estado: "exited" | "running";
}

interface Escenario {
  contenedores?: Contenedor[];
  colgantes?: string[];
  volumenes?: string[];
  cacheLiberada?: string;
  disponible?: boolean;
  fallaEn?: string;
}

/** Un Docker falso: responde a los filtros como el de verdad y registra cada llamada. */
function dockerFalso(e: Escenario): { ejecutor: EjecutorDeDocker; llamadas: string[][] } {
  const llamadas: string[][] = [];
  const ok = (stdout = "") => ({ status: 0, stdout, stderr: "" });
  const ejecutor: EjecutorDeDocker = (args) => {
    llamadas.push([...args]);
    if (e.disponible === false) return { status: 127, stdout: "", stderr: "docker: not found" };
    if (e.fallaEn !== undefined && args.join(" ").includes(e.fallaEn))
      return { status: 1, stdout: "", stderr: "simulado: docker falló" };
    const [a, b] = args;
    if (a === "version") return ok("27.0.0\n");
    if (a === "container" && b === "ls") {
      const proyecto = args
        .find((x) => x.startsWith("label=com.docker.compose.project="))
        ?.slice("label=com.docker.compose.project=".length);
      return ok(
        (e.contenedores ?? [])
          .filter((c) => c.estado === "exited" && c.proyecto === proyecto)
          .map((c) => `${c.id}\t${c.nombre}\tweb:dev\n`)
          .join(""),
      );
    }
    if (a === "container" && b === "rm") return ok(`${args[2]}\n`);
    if (a === "image" && b === "ls") return ok((e.colgantes ?? []).map((i) => `${i}\n`).join(""));
    if (a === "image" && b === "inspect") return ok("1000\n");
    if (a === "image" && b === "rm") return ok(`Deleted: ${args[2]}\n`);
    if (a === "builder" && b === "prune")
      return ok(`Total reclaimed space: ${e.cacheLiberada ?? "0B"}\n`);
    if (a === "volume" && b === "ls") return ok((e.volumenes ?? []).map((v) => `${v}\n`).join(""));
    return { status: 99, stdout: "", stderr: `inesperado: ${args.join(" ")}` };
  };
  return { ejecutor, llamadas };
}

function preparar(e: Escenario) {
  lab = crearLaboratorio();
  const paths = defaultPaths(lab.root);
  const docker = dockerFalso(e);
  const base = { home: lab.home, proceso: procesoSimulado().ejecutor, docker: docker.ejecutor };
  expect(journeyWorktreeCommand(paths, ["create"], { id: TICKET_A }, base).exitCode).toBe(0);
  const wt = join(lab.root, ".claude", "worktrees", "ticket-uno");
  writeFileSync(join(wt, "a.txt"), "a\n");
  lab.gitEn(wt, "add", "-A");
  lab.gitEn(wt, "commit", "-q", "-m", "rama");
  const r = journeyWorktreeCommand(paths, ["integrate"], { id: TICKET_A }, base);
  return { r, llamadas: docker.llamadas, lab };
}

const borrados = (llamadas: string[][], tipo: string) =>
  llamadas.filter((l) => l[0] === tipo && l[1] === "rm").map((l) => l[2]);

describe("barrido de Docker al integrar", () => {
  it("C1: quita los contenedores detenidos del proyecto compose del worktree quitado", () => {
    const { r, llamadas } = preparar({
      contenedores: [{ id: "c1", nombre: "ticket-uno-web-1", proyecto: "ticket-uno", estado: "exited" }],
    });
    expect(r.exitCode).toBe(0);
    expect(borrados(llamadas, "container")).toEqual(["c1"]);
  });

  it("C2: quita las imágenes colgantes", () => {
    const { llamadas } = preparar({ colgantes: ["sha256:i1", "sha256:i2"] });
    expect(borrados(llamadas, "image")).toEqual(["sha256:i1", "sha256:i2"]);
  });

  it("C3: limpia la caché de compilación de más de 24 horas", () => {
    const { llamadas } = preparar({});
    expect(llamadas).toContainEqual(["builder", "prune", "-f", "--filter", "until=24h"]);
  });

  it("C4: reporta los volúmenes huérfanos sin borrar ninguno", () => {
    const { r, llamadas } = preparar({ volumenes: ["ticket-uno_db"] });
    expect(r.stdout).toContain("ticket-uno_db: volumen huérfano, no borrado");
    expect(llamadas.some((l) => l[0] === "volume" && l[1] !== "ls")).toBe(false);
    expect(llamadas.some((l) => l.includes("prune") && l[0] !== "builder")).toBe(false);
  });

  it("C5: no quita contenedores de otro proyecto compose ni en marcha", () => {
    const { llamadas } = preparar({
      contenedores: [
        { id: "ajeno", nombre: "otro-web-1", proyecto: "otro", estado: "exited" },
        { id: "vivo", nombre: "ticket-uno-db-1", proyecto: "ticket-uno", estado: "running" },
      ],
    });
    expect(borrados(llamadas, "container")).toEqual([]);
    const listado = llamadas.find((l) => l[0] === "container" && l[1] === "ls");
    expect(listado).toContain("status=exited");
  });

  it("C6: sin Docker sale con 0 y dice que el barrido se omitió", () => {
    const { r, llamadas } = preparar({ disponible: false });
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("Docker no disponible: barrido omitido");
    expect(llamadas).toHaveLength(1);
  });

  it("C7: un error de Docker deja la salida en 0 con el error en stderr", () => {
    const { r } = preparar({ fallaEn: "builder prune" });
    expect(r.exitCode).toBe(0);
    expect(r.stderr).toContain("simulado: docker falló");
  });

  it("C8: el recibo lleva los ids quitados y los volúmenes reportados", () => {
    const { r, lab: l } = preparar({
      contenedores: [{ id: "c1", nombre: "ticket-uno-web-1", proyecto: "ticket-uno", estado: "exited" }],
      colgantes: ["sha256:i1"],
      volumenes: ["ticket-uno_db"],
    });
    const recibo = /Recibo de Docker: (\S+)/.exec(r.stdout)?.[1];
    expect(recibo).toBeDefined();
    const docker = (JSON.parse(readFileSync(join(l.root, recibo as string), "utf8")) as {
      docker: { contenedores: { id: string }[]; imagenes: { id: string }[]; volumenesReportados: { nombre: string }[] };
    }).docker;
    expect(docker.contenedores.map((c) => c.id)).toEqual(["c1"]);
    expect(docker.imagenes.map((i) => i.id)).toEqual(["sha256:i1"]);
    expect(docker.volumenesReportados.map((v) => v.nombre)).toEqual(["ticket-uno_db"]);
  });

  it("C9: un comando fuera de la lista cerrada se rechaza", () => {
    expect(comandoDockerPermitido(["builder", "prune", "-f", "--filter", "until=24h"])).toBe(true);
    for (const prohibido of [
      ["volume", "rm", "ticket-uno_db"],
      ["volume", "prune", "-f"],
      ["system", "prune", "-a", "-f"],
      ["image", "prune", "-a", "-f"],
      ["container", "rm", "-f", "c1"],
      ["rm", "-f", "c1"],
    ])
      expect(comandoDockerPermitido(prohibido)).toBe(false);
  });

  it("C10: la salida informa los bytes que liberó el barrido", () => {
    const { r } = preparar({ colgantes: ["sha256:i1"], cacheLiberada: "2kB" });
    expect(r.stdout).toMatch(/Docker: .*3000 bytes liberados/);
  });
});

describe("interruptor del barrido", () => {
  it("C13: con VALMEN_BARRIDO_DOCKER=0 y sin Docker inyectado no llama a Docker", () => {
    expect(process.env["VALMEN_BARRIDO_DOCKER"]).toBe("0");
    lab = crearLaboratorio();
    const paths = defaultPaths(lab.root);
    const base = { home: lab.home, proceso: procesoSimulado().ejecutor };
    expect(journeyWorktreeCommand(paths, ["create"], { id: TICKET_A }, base).exitCode).toBe(0);
    const wt = join(lab.root, ".claude", "worktrees", "ticket-uno");
    writeFileSync(join(wt, "a.txt"), "a\n");
    lab.gitEn(wt, "add", "-A");
    lab.gitEn(wt, "commit", "-q", "-m", "rama");
    const r = journeyWorktreeCommand(paths, ["integrate"], { id: TICKET_A }, base);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("Barrido de Docker apagado (VALMEN_BARRIDO_DOCKER=0).");
  });

  it("C14: la configuración de la suite apaga el Docker real", () => {
    const config = readFileSync(join(process.cwd(), "vitest.config.ts"), "utf8");
    expect(config).toMatch(/VALMEN_BARRIDO_DOCKER:\s*"0"/);
  });
});
