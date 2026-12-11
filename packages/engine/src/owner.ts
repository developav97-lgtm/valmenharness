/**
 * El dueño de lo que se crea: el del módulo en `modules:` o, sin él, la persona de `whoami`.
 *
 * El motor no resuelve `whoami` —eso lee git y es del CLI—: recibe el slug ya resuelto. Sin dueño de
 * módulo ni identidad devuelve `undefined`, y quien crea no escribe la clave.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parseConfig, readModules } from "@valmen/adapter";

export function ownerDeCreacion(opciones: {
  readonly root: string;
  /** El módulo del ticket; una feature no lo tiene. */
  readonly module?: string | undefined;
  readonly whoami?: string | undefined;
}): string | undefined {
  if (opciones.module !== undefined) {
    const ruta = join(opciones.root, ".valmen", "config.yaml");
    if (existsSync(ruta)) {
      const dueno = readModules(parseConfig(readFileSync(ruta, "utf8")))[
        opciones.module.toUpperCase()
      ];
      if (dueno !== undefined) return dueno;
    }
  }
  const persona = opciones.whoami?.trim();
  return persona === undefined || persona === "" ? undefined : persona;
}
