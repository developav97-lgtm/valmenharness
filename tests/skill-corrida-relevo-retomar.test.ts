/**
 * La skill `corrida-orquestada` con un subagente nuevo por fase, el relevo del orquestador, la
 * sesión por feature y la sección para retomar una corrida cortada (R-SUB-001, R-SUB-004,
 * R-ORQ-001, R-ORQ-002, R-CRT-003; decisiones D-001 a D-004 del ticket): C1–C19.
 *
 * La skill es texto que un agente obedece: la prueba busca lo que ese texto manda y no ejecuta
 * ningún comando. Que los comandos citados existen lo comprueba
 * `tests/cli-mensajes-coherencia.test.ts`. La regresión de lo que ya existía (C20) la corren
 * las pruebas de la skill, sin cambio.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { adoptProject, syncProject } from "../packages/cli/src/commands.js";

const REPO = process.cwd();
const ID = "corrida-orquestada";
const CATALOGO = join(REPO, "skills");
const COPIAS = join(REPO, ".valmen", "skills");

const aplanar = (t: string): string => t.replace(/\s+/g, " ").replace(/\*\*/g, "");
const sinFrontmatter = (t: string): string => t.replace(/^---\n[\s\S]*?\n---\n/, "");
const referenciasDe = (dir: string): string[] => {
  const carpeta = join(dir, ID, "referencias");
  return existsSync(carpeta)
    ? readdirSync(carpeta)
        .filter((n) => n.endsWith(".md"))
        .sort()
    : [];
};

const SKILL = readFileSync(join(CATALOGO, ID, "SKILL.md"), "utf8");
/** El cuerpo de la skill: lo que el agente carga al invocarla. */
const CUERPO = aplanar(sinFrontmatter(SKILL));
/** El cuerpo y cada `referencias/*.md`: el recorrido completo. */
const RECORRIDO = aplanar(
  [
    sinFrontmatter(SKILL),
    ...referenciasDe(CATALOGO).map((n) =>
      readFileSync(join(CATALOGO, ID, "referencias", n), "utf8"),
    ),
  ].join("\n"),
);
const referencia = (nombre: string): string =>
  aplanar(readFileSync(join(CATALOGO, ID, "referencias", nombre), "utf8"));
/** Una sección `## …` del texto, hasta la siguiente. */
const seccion = (texto: string, titulo: string): string => {
  const i = texto.indexOf(`## ${titulo}`);
  if (i < 0) return "";
  const resto = texto.slice(i + 3);
  const j = resto.indexOf(" ## ");
  return j < 0 ? texto.slice(i) : texto.slice(i, i + 3 + j);
};

let lab: string;
beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-corrida-relevo-"));
  delete process.env["HERMES_HOME"];
});
afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

describe("un subagente nuevo por fase (R-SUB-001, R-SUB-004)", () => {
  it("C1: el cuerpo manda la implementación en un subagente nuevo con el alias de su brief", () => {
    expect(CUERPO).toMatch(
      /Con el plan aprobado, la implementación va en un subagente nuevo[^.]*alias que declara/,
    );
    expect(CUERPO).toContain("`valmen journey brief --id <ID>` de implementación");
  });

  it("C2: el cuerpo prohíbe retomar con `SendMessage` al subagente del análisis para implementar", () => {
    expect(CUERPO).toMatch(
      /Nunca retomes con `SendMessage` al subagente del análisis para implementar/,
    );
  });

  it("C3: la receta pasa `--cliente <c>` a `journey brief` para que declare el alias", () => {
    expect(referencia("subagentes-por-fase.md")).toMatch(
      /`valmen journey brief --id <ID> --cliente <c>[^`]*`[^.]*declare el alias/,
    );
  });

  it("C4: el cierre de fase del subagente es `valmen delegation advance --id <ID> --phase`", () => {
    expect(RECORRIDO).toContain("`valmen delegation advance --id <ID> --phase");
  });

  it("C5: el plan se lee con `valmen show <ID> --section Plan`", () => {
    expect(RECORRIDO).toContain("`valmen show <ID> --section Plan`");
  });

  it("C6: el cuerpo manda la verificación en el navegador a un subagente Sonnet con un brief de verificación", () => {
    expect(CUERPO).toMatch(
      /la verificación en el navegador la hace un subagente Sonnet con un brief de verificación/,
    );
  });

  it("C7: el orquestador lee solo el informe del subagente de verificación y la ruta de la evidencia", () => {
    expect(referencia("subagentes-por-fase.md")).toMatch(
      /el orquestador lee solo su informe y la ruta de la evidencia/,
    );
  });

  it("C8: el `add-evidence` de la verificación lo corre el orquestador", () => {
    expect(referencia("subagentes-por-fase.md")).toMatch(
      /`valmen add-evidence`[^.]*lo corre el orquestador/,
    );
  });
});

describe("el relevo y la sesión por feature (R-ORQ-001, R-ORQ-002)", () => {
  const relevo = (): string => referencia("relevo-y-retomar.md");

  it("C9: el cuerpo manda lanzar cada tramo con el brief de `valmen journey relevo --journey <JOR> --leer`", () => {
    expect(CUERPO).toContain("## Relevo y sesión por feature");
    const s = seccion(CUERPO, "Relevo y sesión por feature");
    expect(s).toContain("`valmen journey relevo --journey <JOR> --leer`");
    expect(s).toContain("`referencias/relevo-y-retomar.md`");
  });

  it("C10: el archivo de estado lleva jornada, delegación, tickets por fase, worktrees y decisiones pendientes", () => {
    expect(relevo()).toMatch(
      /jornada, delegación, tickets por fase, worktrees y decisiones pendientes/,
    );
  });

  it("C11: el archivo de estado vive en `.valmen/journeys/<JOR>/tramo-<N>.md`", () => {
    expect(relevo()).toContain("`.valmen/journeys/<JOR>/tramo-<N>.md`");
  });

  it("C12: la sesión nueva lee el archivo de estado antes de `journey next --wave`", () => {
    const s = seccion(relevo(), "El relevo");
    const lee = s.indexOf("lee el archivo de estado");
    expect(lee).toBeGreaterThanOrEqual(0);
    expect(s.indexOf("`valmen journey next --wave`")).toBeGreaterThan(lee);
  });

  it("C13: el cuerpo manda cada feature en una sesión nueva, no en la sesión madre", () => {
    expect(CUERPO).toMatch(
      /Cada feature se ejecuta en una sesión nueva, no en la sesión madre/,
    );
  });
});

describe("retomar una corrida cortada (R-CRT-003)", () => {
  it("C14: el cuerpo tiene la sección `## Retomar una corrida cortada`", () => {
    expect(CUERPO).toContain("## Retomar una corrida cortada");
  });

  it("C15: la sección nombra el orden status, archivo de estado, resume, commitear e integrar, alinear, pedir la ola", () => {
    const s = seccion(CUERPO, "Retomar una corrida cortada");
    const orden = [
      "`valmen delegation status`",
      "el archivo de estado",
      "`valmen resume --id <ID>`",
      "commitear e integrar",
      "alinear el registro",
      "pedir la ola",
    ].map((frase) => s.indexOf(frase));
    for (const i of orden) expect(i).toBeGreaterThanOrEqual(0);
    expect([...orden].sort((a, b) => a - b)).toEqual(orden);
  });

  it("C16: un worktree en `in_progress` se commitea WIP en su rama sin integrarse a medias", () => {
    expect(referencia("relevo-y-retomar.md")).toMatch(
      /worktree en `in_progress` se commitea WIP en su rama[^.]*sin integrarse a medias/,
    );
  });
});

describe("el tamaño, la versión y la copia", () => {
  it("C17: `valmen sync` con `skill-budget: 6500` no avisa que corrida-orquestada pasa del presupuesto", () => {
    adoptProject(lab, "Demo", {});
    writeConfig(lab);
    const r = syncProject(lab, "Demo", false);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).not.toContain("La skill `corrida-orquestada` pasa del presupuesto");
  });

  it("C18: la skill declara `version: 1.11.0`", () => {
    expect(SKILL).toMatch(/^version:\s*1\.11\.0$/m);
  });

  it("C19: la copia de .valmen/skills es idéntica al catálogo, referencias incluidas", () => {
    expect(readFileSync(join(COPIAS, ID, "SKILL.md"), "utf8")).toBe(SKILL);
    const nombres = referenciasDe(CATALOGO);
    expect(nombres).toContain("subagentes-por-fase.md");
    expect(nombres).toContain("relevo-y-retomar.md");
    expect(referenciasDe(COPIAS)).toEqual(nombres);
    for (const nombre of nombres) {
      expect(readFileSync(join(COPIAS, ID, "referencias", nombre), "utf8")).toBe(
        readFileSync(join(CATALOGO, ID, "referencias", nombre), "utf8"),
      );
    }
  });
});

function writeConfig(dir: string): void {
  // `sync` mide la skill proyectada con el presupuesto que el repositorio declara.
  mkdirSync(join(dir, ".valmen"), { recursive: true });
  writeFileSync(
    join(dir, ".valmen", "config.yaml"),
    "name: Demo\nskill-budget: 6500\n",
    "utf8",
  );
}
