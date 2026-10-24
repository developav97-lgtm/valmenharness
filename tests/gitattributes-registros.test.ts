/**
 * Los registros append-only sin cursor se unen solos en un `git merge`.
 *
 * En la corrida orquestada del 2026-10-23, traer `main` a la rama de cada ticket chocó en
 * `.valmen/approval/uses.jsonl` y `.valmen/journeys/fases.jsonl` (merges 1aece19f, 6ab7db6c,
 * f4ede635, 44f11a67): los dos lados anexan líneas al final y git lo lee como conflicto. Ese
 * merge no pasa por el integrador, así que la unión la declara `.gitattributes` con el driver
 * `union`. Se prueba con el `.gitattributes` real del repositorio en un repositorio de
 * laboratorio: nunca se toca el repositorio real.
 */
import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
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

const USOS = ".valmen/approval/uses.jsonl";
const FASES = ".valmen/journeys/fases.jsonl";
const EVENTOS = ".valmen/journeys/events.jsonl";

let lab: string;
const git = (...args: string[]): string =>
  execFileSync("git", args, { cwd: lab, encoding: "utf8" }).trim();
const escribir = (ruta: string, contenido: string): void => {
  mkdirSync(join(lab, ruta, ".."), { recursive: true });
  writeFileSync(join(lab, ruta), contenido, "utf8");
};
const anexar = (ruta: string, linea: string): void => {
  const previo = readFileSync(join(lab, ruta), "utf8");
  writeFileSync(join(lab, ruta), `${previo}${linea}\n`, "utf8");
};
const uso = (ticketId: string): string =>
  JSON.stringify({
    kind: "approval-quota-use",
    authorizationId: "P",
    ticketId,
    stage: "plan",
  });
const fase = (ticketId: string): string =>
  JSON.stringify({ kind: "journey-phase", version: 1, ticketId, fase: "plan" });

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-gitattributes-"));
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "T");
  const atributos = join(process.cwd(), ".gitattributes");
  if (existsSync(atributos)) copyFileSync(atributos, join(lab, ".gitattributes"));
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

describe(".gitattributes de los registros append-only", () => {
  it("traer main a la rama de un ticket une uses.jsonl y fases.jsonl sin conflicto", () => {
    escribir(USOS, `${uso("BASE")}\n`);
    escribir(FASES, `${fase("BASE")}\n`);
    git("add", "-A");
    git("commit", "-q", "-m", "base");

    git("checkout", "-q", "-b", "valmen/ticket-a");
    anexar(USOS, uso("RAMA"));
    anexar(FASES, fase("RAMA"));
    git("commit", "-q", "-am", "rama");

    git("checkout", "-q", "main");
    anexar(USOS, uso("MAIN"));
    anexar(FASES, fase("MAIN"));
    git("commit", "-q", "-am", "main");

    git("checkout", "-q", "valmen/ticket-a");
    const merge = spawnSync("git", ["merge", "--no-edit", "main"], {
      cwd: lab,
      encoding: "utf8",
    });
    expect(merge.status, merge.stdout + merge.stderr).toBe(0);

    for (const [ruta, linea] of [
      [USOS, uso],
      [FASES, fase],
    ] as const) {
      const lineas = readFileSync(join(lab, ruta), "utf8").split("\n").filter(Boolean);
      expect(lineas).toHaveLength(3);
      expect(lineas[0]).toBe(linea("BASE"));
      expect(lineas).toContain(linea("RAMA"));
      expect(lineas).toContain(linea("MAIN"));
    }
  });

  it("un registro con cursor no se une por líneas: sus cursores deben seguir consecutivos", () => {
    // `journeys/events.jsonl` lleva `cursor`; unirlo por líneas repetiría cursores. Ese lo
    // une el integrador (`unirRegistro`), que renumera.
    const atributo = git("check-attr", "merge", "--", EVENTOS, USOS, FASES);
    expect(atributo).toContain(`${EVENTOS}: merge: unspecified`);
    expect(atributo).toContain(`${USOS}: merge: union`);
    expect(atributo).toContain(`${FASES}: merge: union`);
  });
});
