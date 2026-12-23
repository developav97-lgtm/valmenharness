/**
 * FEATURE-ENGINE-RECIBO-LIMPIEZA-DOCKER-20261223 (R-DOC-005): el recibo de limpieza acepta una
 * sección `docker` y su lector sigue leyendo los recibos viejos, que no la tienen.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  CARPETA_DE_RECIBOS,
  type DockerDelRecibo,
  leerReciboDeLimpieza,
  registrarDockerEnRecibo,
} from "../packages/engine/src/index.js";

let raiz: string | undefined;
afterEach(() => {
  if (raiz !== undefined) rmSync(raiz, { recursive: true, force: true });
  raiz = undefined;
});

function proyecto(): string {
  raiz = mkdtempSync(join(tmpdir(), "valmen-recibo-"));
  mkdirSync(join(raiz, CARPETA_DE_RECIBOS), { recursive: true });
  return raiz;
}

const VIEJO = {
  creado: "2026-12-01T10:00:00.000Z",
  worktrees: [{ carpeta: ".claude/worktrees/ticket-uno", rama: "valmen/ticket-uno", commit: "abc" }],
  respaldos: [{ carpeta: ".valmen/backups/sync/20261101T000000Z", manifiesto: [] }],
};

const DOCKER: DockerDelRecibo = {
  contenedores: [{ id: "c1", nombre: "wt-uno-web-1", imagen: "web:dev" }],
  imagenes: [{ id: "sha256:i1", etiquetas: [] }],
  cacheBytes: 2048,
  volumenesReportados: [{ nombre: "wt-uno_db", bytes: 4096 }],
  bytesLiberados: 10_000,
};

function escribirViejo(root: string): string {
  const ruta = `${CARPETA_DE_RECIBOS}/20261201T100000Z.json`;
  writeFileSync(join(root, ruta), `${JSON.stringify(VIEJO, null, 2)}\n`);
  return ruta;
}

describe("recibo de limpieza con Docker", () => {
  it("C1: un recibo viejo sin docker se lee con docker: null", () => {
    const root = proyecto();
    const r = leerReciboDeLimpieza(root, escribirViejo(root));
    expect(r.worktrees).toEqual(VIEJO.worktrees);
    expect(r.respaldos).toHaveLength(1);
    expect(r.docker).toBeNull();
  });

  it("C2: un recibo con docker devuelve sus entradas", () => {
    const root = proyecto();
    const ruta = `${CARPETA_DE_RECIBOS}/20261202T100000Z.json`;
    writeFileSync(join(root, ruta), JSON.stringify({ ...VIEJO, docker: DOCKER }));
    const r = leerReciboDeLimpieza(root, ruta);
    expect(r.docker).toEqual(DOCKER);
  });

  it("C3: registrar Docker en un recibo existente conserva worktrees y respaldos", () => {
    const root = proyecto();
    const ruta = escribirViejo(root);
    const devuelta = registrarDockerEnRecibo(root, ruta, DOCKER, new Date());
    expect(devuelta).toBe(ruta);
    const r = leerReciboDeLimpieza(root, ruta);
    expect(r.worktrees).toEqual(VIEJO.worktrees);
    expect(r.respaldos).toEqual(VIEJO.respaldos);
    expect(r.docker).toEqual(DOCKER);
  });

  it("C4: registrar Docker sin recibo previo crea uno nuevo en la carpeta de recibos", () => {
    const root = proyecto();
    const ruta = registrarDockerEnRecibo(root, null, DOCKER, new Date("2026-12-23T08:00:00Z"));
    expect(ruta.startsWith(`${CARPETA_DE_RECIBOS}/20261223T080000Z`)).toBe(true);
    const crudo = JSON.parse(readFileSync(join(root, ruta), "utf8")) as Record<string, unknown>;
    expect(crudo["worktrees"]).toEqual([]);
    expect(crudo["respaldos"]).toEqual([]);
    expect(crudo["docker"]).toEqual(DOCKER);
  });

  it("C5: un recibo con JSON inválido falla nombrando su ruta", () => {
    const root = proyecto();
    const ruta = `${CARPETA_DE_RECIBOS}/roto.json`;
    writeFileSync(join(root, ruta), "{ no es json");
    expect(() => leerReciboDeLimpieza(root, ruta)).toThrow(/roto\.json/);
  });
});
