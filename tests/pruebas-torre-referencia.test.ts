/**
 * El script de referencia del candado de N cupos de la torre (R-TOR-001).
 *
 * Corre el script real con `$BASE` temporal. Si la máquina no trae `flock` (macOS), se genera un
 * sustituto en un directorio temporal con `perl`; sin ninguno de los dos, la prueba se omite
 * con su motivo.
 */
import { spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SCRIPT = join(process.cwd(), "templates", "pruebas-torre", "candado-cupos.sh");
const hay = (programa: string): boolean =>
  spawnSync("sh", ["-c", `command -v ${programa}`]).status === 0;
const TIENE_FLOCK = hay("flock");
const TIENE_PERL = hay("perl");

const SHIM_FLOCK = `#!/bin/sh
# Sustituto de flock -n <fd> para máquinas sin el programa.
[ "$1" = "-n" ] && [ -n "$2" ] || exit 64
exec perl -e 'use Fcntl ":flock"; open(my $f, "<&=", $ARGV[0]) or exit 2; exit(flock($f, LOCK_EX|LOCK_NB) ? 0 : 1);' "$2"
`;

const HOLDER = `use Fcntl ":flock"; $|=1; open(F, ">", $ARGV[0]); flock(F, LOCK_EX) or die; print "ok\\n"; sleep 60;`;

let base: string;
let utiles: string;
let retenedores: ReturnType<typeof spawn>[];

function entorno(): NodeJS.ProcessEnv {
  return { ...process.env, PATH: `${utiles}${delimiter}${process.env.PATH ?? ""}`, BASE: base };
}

function correr(comando: string) {
  return spawnSync("bash", ["-c", `. "${SCRIPT}"; ${comando}`], {
    env: entorno(),
    encoding: "utf8",
    timeout: 20000,
  });
}

/** Ocupa el cupo `n` (de la fila pesada, o de la liviana) desde otro proceso hasta que la prueba termine. */
async function ocupar(n: number, archivo = "carril"): Promise<void> {
  const p = spawn("perl", ["-e", HOLDER, join(base, `${archivo}.${n}.lock`)], {
    stdio: ["ignore", "pipe", "ignore"],
  });
  retenedores.push(p);
  await new Promise<void>((resolve) => p.stdout?.once("data", () => resolve()));
}

beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), "torre-base-"));
  utiles = mkdtempSync(join(tmpdir(), "torre-utiles-"));
  retenedores = [];
  if (!TIENE_FLOCK) {
    writeFileSync(join(utiles, "flock"), SHIM_FLOCK);
    chmodSync(join(utiles, "flock"), 0o755);
  }
});

afterEach(() => {
  for (const p of retenedores) p.kill("SIGKILL");
  rmSync(base, { recursive: true, force: true });
  rmSync(utiles, { recursive: true, force: true });
});

describe.skipIf(!TIENE_FLOCK && !TIENE_PERL)(
  "candado de cupos de la torre (omitida: ni flock ni perl en esta máquina)",
  () => {
    it("C1: toma un cupo libre sobre carril.<n>.lock y corre el comando", () => {
      const r = correr("con_cupo -- sh -c 'echo corrió; exit 3'");
      expect(r.stdout).toContain("corrió");
      expect(r.status).toBe(3);
      expect(r.stderr).not.toContain("esperó");
      expect(existsSync(join(base, "carril.1.lock"))).toBe(true);
    });

    it("C2: con todos los cupos ocupados espera e informa los segundos", async () => {
      await ocupar(1);
      await ocupar(2);
      const r = spawn("bash", ["-c", `. "${SCRIPT}"; con_cupo -- echo adentro`], {
        env: entorno(),
      });
      let err = "";
      let out = "";
      r.stderr.on("data", (d) => (err += String(d)));
      r.stdout.on("data", (d) => (out += String(d)));
      await new Promise((resolve) => setTimeout(resolve, 1500));
      expect(out).toBe("");
      retenedores[0]?.kill("SIGKILL");
      await new Promise((resolve) => r.once("close", resolve));
      expect(out).toContain("adentro");
      expect(err).toMatch(/\[pruebas-torre\] esperó \d+s por un cupo/);
    });

    it.each([
      { nombre: "sin cupos son 2: con ambos ocupados no hay tercero", cupos: undefined, ocupados: [1, 2], tercero: false },
      { nombre: "sin cupos son 2: con uno ocupado toma el segundo", cupos: undefined, ocupados: [1], tercero: false },
      { nombre: "cupos=3: con dos ocupados toma el tercero", cupos: "3\n", ocupados: [1, 2], tercero: true },
    ])("C3: $nombre", async ({ cupos, ocupados, tercero }) => {
      if (cupos !== undefined) writeFileSync(join(base, "cupos"), cupos);
      for (const n of ocupados) await ocupar(n);
      const r = spawn("bash", ["-c", `. "${SCRIPT}"; con_cupo -- echo adentro`], { env: entorno() });
      retenedores.push(r);
      let out = "";
      r.stdout.on("data", (d) => (out += String(d)));
      await new Promise((resolve) => setTimeout(resolve, 1200));
      const entro = out.includes("adentro");
      expect(entro).toBe(tercero || ocupados.length < 2);
      expect(existsSync(join(base, "carril.3.lock"))).toBe(tercero);
    });

    it("C4: el cupo queda libre cuando el proceso del comando muere", () => {
      writeFileSync(join(base, "cupos"), "1\n");
      const muerto = spawnSync(
        "bash",
        ["-c", `. "${SCRIPT}"; con_cupo -- sh -c 'kill -9 $PPID'`],
        { env: entorno(), encoding: "utf8", timeout: 20000 },
      );
      expect(muerto.status).not.toBe(0);
      const r = correr("con_cupo -- echo libre");
      expect(r.stdout).toContain("libre");
      expect(r.stderr).not.toContain("esperó");
      expect(readFileSync(join(base, "cupos"), "utf8")).toBe("1\n");
    });

    /** Lanza `con_cupo` y devuelve si entró en `ms` milisegundos, con lo que escribió en stderr. */
    async function entraEn(comando: string, ms: number): Promise<{ entro: boolean; err: string }> {
      const r = spawn("bash", ["-c", `. "${SCRIPT}"; ${comando}`], { env: entorno() });
      retenedores.push(r);
      let out = "";
      let err = "";
      r.stdout.on("data", (d) => (out += String(d)));
      r.stderr.on("data", (d) => (err += String(d)));
      await new Promise((resolve) => setTimeout(resolve, ms));
      return { entro: out.includes("adentro"), err };
    }

    it("C5: con cupos-livianos, una liviana no espera a la fila pesada ocupada", async () => {
      writeFileSync(join(base, "cupos"), "1\n");
      writeFileSync(join(base, "cupos-livianos"), "2\n");
      await ocupar(1);
      const { entro, err } = await entraEn("con_cupo --liviana -- echo adentro", 1200);
      expect(entro).toBe(true);
      expect(err).not.toContain("esperó");
      expect(existsSync(join(base, "carril-liviano.1.lock"))).toBe(true);
    });

    it("C6: sin cupos-livianos, una liviana va a la fila pesada como antes", async () => {
      writeFileSync(join(base, "cupos"), "1\n");
      await ocupar(1);
      const { entro } = await entraEn("con_cupo --liviana -- echo adentro", 1200);
      expect(entro).toBe(false);
      expect(existsSync(join(base, "carril-liviano.1.lock"))).toBe(false);
    });

    it("C7: con la fila liviana llena, la liviana espera e informa el cupo liviano", async () => {
      writeFileSync(join(base, "cupos-livianos"), "1\n");
      await ocupar(1, "carril-liviano");
      const r = spawn("bash", ["-c", `. "${SCRIPT}"; con_cupo --liviana -- echo adentro`], {
        env: entorno(),
      });
      let out = "";
      let err = "";
      r.stdout.on("data", (d) => (out += String(d)));
      r.stderr.on("data", (d) => (err += String(d)));
      await new Promise((resolve) => setTimeout(resolve, 1500));
      expect(out).toBe("");
      retenedores[0]?.kill("SIGKILL");
      await new Promise((resolve) => r.once("close", resolve));
      expect(out).toContain("adentro");
      expect(err).toMatch(/\[pruebas-torre\] esperó \d+s por un cupo liviano/);
    });

    it("C8: una pesada no usa la fila liviana aunque esté libre", async () => {
      writeFileSync(join(base, "cupos"), "1\n");
      writeFileSync(join(base, "cupos-livianos"), "3\n");
      await ocupar(1);
      const { entro } = await entraEn("con_cupo -- echo adentro", 1200);
      expect(entro).toBe(false);
    });
  },
);
