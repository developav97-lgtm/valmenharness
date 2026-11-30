/**
 * Perfil de subagente sin navegador, computer-use ni herramientas ccd
 * (SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129): una prueba por regla pedida (C1–C10).
 * Las regresiones (C11) son las pruebas existentes de `AGENTS.subagente.md` y del brief.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  SUBAGENT_PROFILE_ID,
  SUBAGENT_PROFILE_PATH,
  SUBAGENT_PROFILE_TOOLS,
  projectFiles,
} from "../packages/adapter/src/index.js";
import {
  SEPARADOR_DEL_TICKET,
  armarBriefDeSubagente,
  renderBriefDeSubagente,
} from "../packages/engine/src/index.js";
import { crearEntornoOla, type EntornoOla } from "./helpers/ola.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

let lab: string;

function escribir(ruta: string, contenido: string): void {
  mkdirSync(dirname(ruta), { recursive: true });
  writeFileSync(ruta, contenido, "utf8");
}

function scaffold(config = "name: Demo\n"): void {
  escribir(join(lab, ".valmen", "config.yaml"), config);
  escribir(
    join(lab, ".valmen", "rules", "proyecto.md"),
    "# Proyecto\n\n## Idioma\n\nTodo en español.\n",
  );
}

function perfil(config?: string): string | undefined {
  return projectFiles(lab, "Demo", config).files.find(
    (f) => f.path === SUBAGENT_PROFILE_PATH,
  )?.content;
}

/** La línea `tools:` del frontmatter, ya partida. */
function herramientas(texto: string): string[] {
  const linea = texto.split("\n").find((l) => l.startsWith("tools:"));
  expect(linea, "línea tools:").toBeDefined();
  return (linea as string)
    .slice("tools:".length)
    .split(",")
    .map((t) => t.trim());
}

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-perfil-subagente-"));
});
afterEach(() => rmSync(lab, { recursive: true, force: true }));

describe("el perfil proyectado", () => {
  it("C1: con el runtime claude y sin la clave, sync proyecta .claude/agents/valmen-subagente.md", () => {
    scaffold();
    const texto = perfil();
    expect(SUBAGENT_PROFILE_ID).toBe("valmen-subagente");
    expect(SUBAGENT_PROFILE_PATH).toBe(".claude/agents/valmen-subagente.md");
    expect(texto).toBeDefined();
    expect(texto).toContain("<!-- GENERADO POR valmen");
    expect(texto).toContain("name: valmen-subagente");
    expect(texto).not.toMatch(/^model:/m);
  });

  it("C1: sin el runtime claude no se proyecta", () => {
    scaffold("name: Demo\nruntimes:\n  - codex\n");
    expect(perfil()).toBeUndefined();
  });

  it("C2: no lleva herramientas de navegador", () => {
    scaffold();
    const lista = herramientas(perfil() as string);
    for (const prefijo of [
      "mcp__Claude_Browser__",
      "mcp__Control_Chrome__",
      "mcp__claude-in-chrome__",
    ]) {
      expect(lista.filter((t) => t.startsWith(prefijo))).toEqual([]);
    }
  });

  it("C3: no lleva herramientas de computer-use", () => {
    scaffold();
    expect(
      herramientas(perfil() as string).filter((t) => t.startsWith("mcp__computer-use__")),
    ).toEqual([]);
  });

  it("C4: no lleva herramientas ccd", () => {
    scaffold();
    expect(
      herramientas(perfil() as string).filter((t) => t.startsWith("mcp__ccd_")),
    ).toEqual([]);
  });

  it("C5: la línea tools: es exactamente la allowlist, sin comodines ni vacíos", () => {
    scaffold();
    const lista = herramientas(perfil() as string);
    expect(lista).toEqual([...SUBAGENT_PROFILE_TOOLS]);
    expect(lista.length).toBeGreaterThan(0);
    for (const t of lista) {
      expect(t).not.toBe("");
      expect(t).not.toContain("*");
    }
    expect(lista).toContain("Bash");
    expect(lista).toContain("mcp__valmen__buscar_memoria");
    expect(lista).not.toContain("Agent");
    expect(lista).not.toContain("mcp__valmen__cerrar_qa");
  });

  it("C6: con subagent-profile: off no se proyecta", () => {
    scaffold("name: Demo\nsubagent-profile: off\n");
    expect(perfil()).toBeUndefined();
  });

  it("C7: un valor desconocido falla y nombra los admitidos", () => {
    scaffold("name: Demo\nsubagent-profile: tal-vez\n");
    expect(() => perfil()).toThrow(/subagent-profile.*on, off|on, off.*subagent-profile/s);
  });
});

describe("el brief", () => {
  const ID = "SECURITY-ADAPTER-PERFIL-BRIEF-20261129";
  let entorno: EntornoOla;

  beforeEach(() => {
    entorno = crearEntornoOla();
  });
  afterEach(() => entorno.limpiar());

  function brief(estado: string, config?: string, cliente?: "claude" | "codex"): string {
    if (config !== undefined) {
      writeFileSync(join(entorno.root, ".valmen", "config.yaml"), config);
    }
    writeFixtureTicket(entorno.root, {
      id: ID,
      workflowStatus: estado,
      type: "FEATURE",
      module: "ADAPTER",
      plan: "- Paso 1.",
      criterios: "- [ ] C1\n      <!-- verify: manual -->",
    });
    return renderBriefDeSubagente(
      armarBriefDeSubagente({ project: entorno.project(), ticketId: ID, cliente }),
    );
  }

  const proyectar = (): void =>
    escribir(join(entorno.root, SUBAGENT_PROFILE_PATH), "# perfil\n");

  it.each([
    ["intake", "analysis"],
    ["analyzed", "plan"],
    ["approved", "implementation"],
  ])("C8: un ticket en %s (%s) nombra el tipo valmen-subagente", (estado) => {
    proyectar();
    expect(brief(estado)).toContain(
      "Tipo de subagente: valmen-subagente (lánzalo con ese subagent_type",
    );
  });

  it("C8: sin el archivo proyectado no nombra tipo, y la verificación tampoco", () => {
    expect(brief("approved")).not.toContain("Tipo de subagente");
  });

  it("C9: con subagent-profile: off no nombra tipo aunque el archivo exista", () => {
    proyectar();
    const texto = brief("approved", `project-id: ola-lab\nsubagent-profile: off\n`);
    expect(texto).not.toContain("Tipo de subagente");
  });

  it("C9: un cliente que no es claude no nombra tipo", () => {
    proyectar();
    expect(brief("approved", undefined, "codex")).not.toContain("Tipo de subagente");
  });

  it("C10: la parte común hasta el separador es la misma con el perfil activo y desactivado", () => {
    proyectar();
    const activo = brief("approved");
    const apagado = brief("approved", `project-id: ola-lab\nsubagent-profile: off\n`);
    const comun = (t: string): string => t.slice(0, t.indexOf(SEPARADOR_DEL_TICKET));
    expect(comun(activo).length).toBeGreaterThan(0);
    expect(comun(activo)).toBe(comun(apagado));
    expect(activo).not.toBe(apagado);
  });
});

describe("el archivo del perfil lo reconoce Claude Code", () => {
  it("C15: el frontmatter es lo primero del archivo, como exige Claude Code para cargar un agente", () => {
    scaffold();
    const texto = perfil();
    expect(texto, "perfil proyectado").toBeDefined();
    expect((texto as string).split("\n").slice(0, 2)).toEqual([
      "---",
      `name: ${SUBAGENT_PROFILE_ID}`,
    ]);
  });

  it("C15: la marca de archivo generado sigue en el archivo, después del frontmatter", () => {
    scaffold();
    const texto = perfil() as string;
    const cierre = texto.indexOf("\n---\n", 4);
    expect(cierre).toBeGreaterThan(0);
    expect(texto.indexOf("GENERADO POR valmen")).toBeGreaterThan(cierre);
  });
});
