/**
 * El proyecto declara los comandos de su suite completa (FEATURE-CORE-SUITE-PROYECTO-20261109, R-SPR-001).
 *
 * `full-suite-commands` de `.valmen/config.yaml` es opcional: sin ella la suite es `npx vitest run`.
 * `valmen doctor` la muestra y avisa de los comandos que `test-commands` no autoriza.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { doctorCommand } from "../packages/cli/src/setup.js";
import type { RegistryPaths } from "../packages/engine/src/discovery.js";
import { suiteCompletaDelProyecto } from "../packages/engine/src/index.js";

const sueltos: string[] = [];
afterEach(() => {
  for (const d of sueltos.splice(0)) rmSync(d, { recursive: true, force: true });
});

function proyecto(config: string | null): string {
  const root = mkdtempSync(join(tmpdir(), "valmen-suite-"));
  sueltos.push(root);
  if (config !== null) {
    mkdirSync(join(root, ".valmen"), { recursive: true });
    writeFileSync(join(root, ".valmen", "config.yaml"), config);
  }
  return root;
}

const TEST_COMMANDS = "test-commands:\n  - npx vitest run\n  - sh .valmen/scripts/ng-test.sh\n";

describe("R-SPR-001: el proyecto declara su suite completa", () => {
  const casos: ReadonlyArray<[string, string | null, unknown]> = [
    [
      "C1 con la clave: orden declarado y origen config",
      `${TEST_COMMANDS}full-suite-commands:\n  - sh .valmen/scripts/ng-test.sh\n  - npx vitest run\n`,
      { comandos: ["sh .valmen/scripts/ng-test.sh", "npx vitest run"], origen: "config", noAutorizados: [] },
    ],
    ["C2 sin config.yaml: por defecto", null, { comandos: ["npx vitest run"], origen: "defecto", noAutorizados: [] }],
    ["C2 sin la clave: por defecto", "project-id: x\n", { comandos: ["npx vitest run"], origen: "defecto", noAutorizados: [] }],
    [
      "C6 un comando fuera de test-commands es no autorizado",
      `${TEST_COMMANDS}full-suite-commands:\n  - npx vitest run\n  - make e2e\n`,
      { comandos: ["npx vitest run", "make e2e"], origen: "config", noAutorizados: ["make e2e"] },
    ],
    [
      "C6 un prefijo palabra a palabra sí autoriza",
      "test-commands:\n  - npx vitest\nfull-suite-commands:\n  - npx vitest run\n  - npx vitestx run\n",
      { comandos: ["npx vitest run", "npx vitestx run"], origen: "config", noAutorizados: ["npx vitestx run"] },
    ],
  ];
  it.each(casos)("%s", (_n, config, esperado) => {
    expect(suiteCompletaDelProyecto(proyecto(config))).toEqual(esperado);
  });

  const errores: ReadonlyArray<[string, string]> = [
    ["C3 un mapa no es lista de textos", "full-suite-commands:\n  a: b\n"],
    ["C4 la lista vacía", "full-suite-commands: []\n"],
    ["C5 un comando vacío", 'full-suite-commands:\n  - npx vitest run\n  - ""\n'],
  ];
  it.each(errores)("%s falla nombrando la clave", (_n, config) => {
    expect(() => suiteCompletaDelProyecto(proyecto(config))).toThrow(/full-suite-commands/);
  });
});

describe("R-SPR-001: valmen doctor muestra la suite", () => {
  const sonda = { env: {}, codegraph: () => ({ estado: "no-instalado" as const }) };
  const paths = (root: string): RegistryPaths => ({ root, ticketsDir: "tickets" });

  it("C7 C8 C9 con suite, por defecto y con comando no autorizado", async () => {
    const base = await doctorCommand(paths(proyecto("project-id: x\n")), sonda);
    expect(base.stdout).toContain("npx vitest run (por defecto del harness)");
    expect(base.stdout).toContain("full-suite-commands");

    const declarada = await doctorCommand(
      paths(proyecto(`${TEST_COMMANDS}full-suite-commands:\n  - npx vitest run\n  - sh .valmen/scripts/ng-test.sh\n`)),
      sonda,
    );
    expect(declarada.stdout).toMatch(/✓ Suite completa\s+npx vitest run · sh \.valmen\/scripts\/ng-test\.sh/);

    const ajena = await doctorCommand(
      paths(proyecto(`${TEST_COMMANDS}full-suite-commands:\n  - make e2e\n`)),
      sonda,
    );
    expect(ajena.stdout).toMatch(/Suite completa[^\n]*make e2e/);
    expect(ajena.stdout).toContain("test-commands");
    expect(ajena.exitCode).toBe(base.exitCode);
  });
});
