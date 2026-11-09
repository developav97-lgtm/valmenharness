/**
 * La suite completa del proyecto: los comandos que prueban todo el producto (R-SPR-001).
 *
 * Sale de `full-suite-commands` de `.valmen/config.yaml`; sin el archivo o sin la clave es
 * `npx vitest run`, así que un proyecto que ya usa ese comando no declara nada.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { DEFAULT_FULL_SUITE_COMMANDS, parseConfig, readFullSuiteCommands } from "@valmen/adapter";
import { EXIT_INVARIANT, fail, toFailure } from "@valmen/core";
import { partirComando } from "@valmen/gate";

import { testCommands } from "./gate.js";

export interface SuiteCompleta {
  readonly comandos: readonly string[];
  readonly origen: "config" | "defecto";
  /** Comandos que no empiezan con un prefijo de `test-commands` (misma regla que qa-agent). */
  readonly noAutorizados: readonly string[];
}

function autorizado(comando: string, permitidos: readonly string[]): boolean {
  const partes = partirComando(comando);
  return (
    partes.length > 0 &&
    permitidos.some((p) => {
      const esperado = partirComando(p);
      return (
        esperado.length > 0 &&
        esperado.length <= partes.length &&
        esperado.every((x, i) => x === partes[i])
      );
    })
  );
}

export function suiteCompletaDelProyecto(root: string): SuiteCompleta {
  const ruta = join(root, ".valmen", "config.yaml");
  let declarados: readonly string[] | null = null;
  if (existsSync(ruta)) {
    try {
      declarados = readFullSuiteCommands(parseConfig(readFileSync(ruta, "utf8")));
    } catch (caught) {
      return fail(toFailure(caught).message, EXIT_INVARIANT);
    }
  }
  const comandos = declarados ?? DEFAULT_FULL_SUITE_COMMANDS;
  const permitidos = testCommands(root);
  return {
    comandos,
    origen: declarados === null ? "defecto" : "config",
    // El valor por defecto es del harness, no una declaración del proyecto: no se audita.
    noAutorizados: declarados === null ? [] : comandos.filter((c) => !autorizado(c, permitidos)),
  };
}
