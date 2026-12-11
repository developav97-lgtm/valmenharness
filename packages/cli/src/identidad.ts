/**
 * La persona de esta máquina (R-OWN-001): de `people:` en `config.yaml`, o de la identidad de git.
 *
 * Es una afirmación local, no una autenticación: no sustituye el canal humano ni las frases literales
 * que exigen las autorizaciones. El git se inyecta para que la prueba no dependa del de quien la corre.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parseConfig, readPeople } from "@valmen/adapter";
import { ownerDeCreacion } from "@valmen/engine";

/** Lo que git sabe de quien trabaja: cualquiera de los dos puede faltar. */
export interface GitIdentidad {
  readonly email?: string;
  readonly name?: string;
}

/** Quien lee la identidad de git de `cwd`. */
export type LectorGit = (cwd: string) => GitIdentidad;

function leerClave(cwd: string, clave: string): string | undefined {
  try {
    const valor = execFileSync("git", ["config", "--get", clave], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return valor === "" ? undefined : valor;
  } catch {
    // git sin la clave sale con 1, y sin git no hay identidad: en los dos casos no hay valor.
    return undefined;
  }
}

/** La implementación real: `git config --get user.email` y `user.name`, sin shell. */
export const leerGitIdentidad: LectorGit = (cwd) => {
  const email = leerClave(cwd, "user.email");
  const name = leerClave(cwd, "user.name");
  return {
    ...(email === undefined ? {} : { email }),
    ...(name === undefined ? {} : { name }),
  };
};

/** `Ángela María` → `angela-maria`: minúsculas, sin tildes, espacios a guion. */
export function normalizarNombre(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function personasDelProyecto(root: string): Readonly<Record<string, string>> {
  const ruta = join(root, ".valmen", "config.yaml");
  if (!existsSync(ruta)) return {};
  return readPeople(parseConfig(readFileSync(ruta, "utf8")));
}

/**
 * El slug de quien trabaja: `people[correo]`, si no la parte local del correo en minúsculas, si no el
 * nombre normalizado; `undefined` sin ninguno. Un `people:` inválido lanza.
 */
export function resolverIdentidad(opciones: {
  readonly root: string;
  readonly git?: LectorGit;
}): string | undefined {
  const git = (opciones.git ?? leerGitIdentidad)(opciones.root);
  const correo = git.email?.trim().toLowerCase();
  const personas = personasDelProyecto(opciones.root);
  if (correo !== undefined && correo !== "") {
    const declarado = personas[correo];
    if (declarado !== undefined) return declarado;
    const local = correo.split("@")[0] ?? "";
    if (local !== "") return local;
  }
  const nombre = normalizarNombre(git.name ?? "");
  return nombre === "" ? undefined : nombre;
}

/**
 * El dueño de lo que se crea ahora: el de `modules:` para el módulo, o la persona de `whoami`.
 * `undefined` si no hay ninguno: quien crea no escribe la clave.
 */
export function ownerParaCrear(
  root: string,
  module?: string,
  git?: LectorGit,
): string | undefined {
  const whoami = resolverIdentidad({ root, ...(git === undefined ? {} : { git }) });
  return ownerDeCreacion({ root, module, whoami });
}
