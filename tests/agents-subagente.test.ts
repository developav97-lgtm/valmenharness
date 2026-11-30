/**
 * `AGENTS.subagente.md`: el contexto base corto que `valmen sync` proyecta para los subagentes
 * (FEATURE-ADAPTER-AGENTS-CORTO-SUBAGENTE-20261129).
 *
 * Una prueba por regla pedida (C1–C11) y las regresiones de lo que el cambio toca (C12–C13): el
 * `AGENTS.md` de siempre no cambia y `sync` sin `--check` no falla por el tamaño del corto.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  SUBAGENT_AGENTS_BUDGET_DEFAULT,
  SUBAGENT_AGENTS_PATH,
  SUBAGENT_COMMANDS,
  loadProjectModel,
  parseConfig,
  projectAgentsMd,
  projectFiles,
  projectSubagentAgentsMd,
  readSubagentBudget,
} from "../packages/adapter/src/index.js";
import { banderasDeRuta, existeComando } from "../packages/cli/src/command-table.js";
import { syncProject } from "../packages/cli/src/commands.js";
import { armarBriefDeSubagente, renderBriefDeSubagente } from "../packages/engine/src/index.js";
import { crearEntornoOla, type EntornoOla } from "./helpers/ola.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

let lab: string;

function escribir(ruta: string, contenido: string): void {
  mkdirSync(join(ruta, ".."), { recursive: true });
  writeFileSync(ruta, contenido, "utf8");
}

function scaffold(rules: Record<string, string>, config = "name: Demo\n"): void {
  escribir(join(lab, ".valmen", "config.yaml"), config);
  for (const [nombre, contenido] of Object.entries(rules)) {
    escribir(join(lab, ".valmen", "rules", nombre), contenido);
  }
}

function proyectado(ruta: string): string {
  const archivo = projectFiles(lab, "Demo").files.find((file) => file.path === ruta);
  expect(archivo, `${ruta} proyectado`).toBeDefined();
  return (archivo as { content: string }).content;
}

const bytes = (texto: string): number => Buffer.byteLength(texto, "utf8");

const PARRAFO =
  "La regla pide que cada pantalla declare su estado vacío y que el texto del estado vacío diga qué hacer a continuación, " +
  "con un ejemplo concreto que la persona pueda copiar y sin jerga interna del equipo que la escribió, para que nadie tenga que adivinar.";

/** Un archivo de estándares con `n` secciones largas, con «Por qué» y «Visto en». */
function estandares(n: number): string {
  const secciones = Array.from({ length: n }, (_, i) =>
    [
      `## Regla número ${i + 1} del área`,
      "",
      `${PARRAFO} ${PARRAFO} ${PARRAFO}`,
      "",
      `**Por qué:** MARCADOR-POR-QUE-${i + 1} ${PARRAFO} ${PARRAFO}`,
      `**Visto en:** TICKET-${i + 1} (2026-10-01)`,
      "",
    ].join("\n"),
  );
  return ["# Estándares de proceso", "", "Reglas que este proyecto ya decidió.", "", ...secciones].join("\n");
}

const PROYECTO = [
  "# Cómo se trabaja en este repositorio",
  "",
  "Este repositorio es el harness y se gestiona con su propio registro.",
  "",
  "## Idioma",
  "",
  "Todo se escribe en español: respuestas, commits y documentación.",
  "",
].join("\n");

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-agents-subagente-"));
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

describe("el archivo proyectado", () => {
  it("C1: projectFiles incluye AGENTS.subagente.md con «Cómo se responde» y sin el informe del agente", () => {
    scaffold({ "proyecto.md": PROYECTO });
    const texto = proyectado(SUBAGENT_AGENTS_PATH);

    expect(SUBAGENT_AGENTS_PATH).toBe("AGENTS.subagente.md");
    expect(texto).toContain("<!-- GENERADO POR valmen");
    expect(texto).toContain("## Cómo se responde");
    expect(texto).toContain("La respuesta va en la primera línea");
    // El informe de un subagente lo fija el brief: no se repite aquí.
    expect(texto).not.toContain("informe de diez líneas");
    expect(texto).toContain("Idioma");
  });

  it("C2: lleva la tabla de comandos exactos y ninguna sección de flujo, invariantes ni entrega", () => {
    scaffold({ "proyecto.md": PROYECTO });
    const texto = proyectado(SUBAGENT_AGENTS_PATH);

    for (const comando of SUBAGENT_COMMANDS) expect(texto).toContain(`\`${comando.comando}\``);
    expect(texto).toContain("valmen resume --id <ID>");
    for (const titulo of [
      "## Flujo de trabajo",
      "## Invariantes de operación",
      "## Entrega y documentación",
      "### Modo directo, sin registro",
    ]) {
      expect(texto).not.toContain(titulo);
    }
  });

  it("C3: con un AGENTS.md de unos 50 KB pesa 8 000 B o menos por defecto, sin «Por qué»", () => {
    scaffold({ "estandares-proceso.md": estandares(40), "proyecto.md": PROYECTO });
    expect(bytes(proyectado("AGENTS.md"))).toBeGreaterThan(50000);

    const texto = proyectado(SUBAGENT_AGENTS_PATH);
    expect(SUBAGENT_AGENTS_BUDGET_DEFAULT).toBe(8000);
    expect(bytes(texto)).toBeLessThanOrEqual(8000);
    expect(texto).not.toContain("MARCADOR-POR-QUE");
    expect(texto).not.toContain("Visto en");
  });

  it("C3: cada regla entra como una viñeta con su título y su primer párrafo, con tope de 240 caracteres", () => {
    scaffold({ "estandares-proceso.md": estandares(3), "proyecto.md": PROYECTO });
    const texto = proyectado(SUBAGENT_AGENTS_PATH);

    expect(texto).toContain("## Estándares de proceso");
    const vinetas = texto.split("\n").filter((linea) => linea.startsWith("- **Regla número"));
    expect(vinetas).toHaveLength(3);
    for (const vineta of vinetas) expect(vineta.length).toBeLessThanOrEqual(240 + 40);
    expect(vinetas[0]).toContain("La regla pide que cada pantalla declare su estado vacío");
  });

  it("C4: con un tope menor que las reglas reducidas deja solo los títulos y el puntero a las reglas", () => {
    scaffold({ "estandares-proceso.md": estandares(8), "proyecto.md": PROYECTO });
    const model = loadProjectModel(lab, "Demo");
    const completo = projectSubagentAgentsMd(model, 1_000_000);
    expect(completo.nivel).toBe("completo");
    expect(completo.content).toContain("La regla pide que cada pantalla declare");

    const reducido = projectSubagentAgentsMd(model, bytes(completo.content) - 1);
    expect(reducido.nivel).toBe("titulos");
    expect(reducido.content).not.toContain("La regla pide que cada pantalla declare");
    for (let i = 1; i <= 8; i++) expect(reducido.content).toContain(`Regla número ${i} del área`);
    expect(reducido.content).toContain(".valmen/rules/");
    expect(bytes(reducido.content)).toBeLessThan(bytes(completo.content));
  });

  it("la proyección es determinista", () => {
    scaffold({ "estandares-proceso.md": estandares(5), "proyecto.md": PROYECTO });
    expect(proyectado(SUBAGENT_AGENTS_PATH)).toBe(proyectado(SUBAGENT_AGENTS_PATH));
  });
});

describe("el tope", () => {
  it("C5: sin la clave vale 8 000 y con ella lo que declara", () => {
    expect(readSubagentBudget(parseConfig("name: Demo\n"))).toBe(8000);
    expect(readSubagentBudget(parseConfig("subagent-agents-budget: 4500\n"))).toBe(4500);
  });

  it.each(["abc", "999", "-5", "1.5"])("C5: «%s» falla con un mensaje que nombra la clave", (valor) => {
    expect(() => readSubagentBudget(parseConfig(`subagent-agents-budget: ${valor}\n`))).toThrow(
      /subagent-agents-budget/,
    );
  });

  it("C5: un tope inválido hace fallar la proyección entera con la clave nombrada", () => {
    scaffold({ "proyecto.md": PROYECTO }, "name: Demo\nsubagent-agents-budget: pocos\n");
    expect(() => projectFiles(lab, "Demo")).toThrow(/subagent-agents-budget/);
  });
});

describe("sync --check", () => {
  it("C6: falla con el archivo ausente y con el archivo editado a mano", () => {
    scaffold({ "proyecto.md": PROYECTO });
    expect(syncProject(lab, "Demo", false).exitCode).toBe(0);
    expect(syncProject(lab, "Demo", true).exitCode).toBe(0);

    rmSync(join(lab, SUBAGENT_AGENTS_PATH));
    const ausente = syncProject(lab, "Demo", true);
    expect(ausente.exitCode).not.toBe(0);
    expect(ausente.stderr + ausente.stdout).toContain("AGENTS.subagente.md (falta)");

    expect(syncProject(lab, "Demo", false).exitCode).toBe(0);
    const ruta = join(lab, SUBAGENT_AGENTS_PATH);
    writeFileSync(ruta, readFileSync(ruta, "utf8") + "\nUna línea a mano.\n", "utf8");
    const editado = syncProject(lab, "Demo", true);
    expect(editado.exitCode).not.toBe(0);
    expect(editado.stderr + editado.stdout).toContain("AGENTS.subagente.md");
  });

  it("C7: falla diciendo cuántos bytes sobran cuando ni los títulos caben en el tope", () => {
    scaffold(
      { "estandares-proceso.md": estandares(6), "proyecto.md": PROYECTO },
      "name: Demo\nsubagent-agents-budget: 1000\n",
    );
    // Sin --check escribe aunque se pase (C13); con --check, la misma proyección es un error.
    expect(syncProject(lab, "Demo", false).exitCode).toBe(0);
    const resultado = syncProject(lab, "Demo", true);
    const texto = resultado.stderr + resultado.stdout;

    expect(resultado.exitCode).not.toBe(0);
    expect(texto).toMatch(/AGENTS\.subagente\.md pasa del tope: [\d ]+ B \(~[\d ]+ tokens\) contra 1 000 B, [\d ]+ B de más/);
    expect(texto).toContain("subagent-agents-budget");
    expect(texto).toContain(".valmen/rules/");
  });

  it("C7: con el corto dentro del tope, --check pasa y muestra su tamaño", () => {
    scaffold({ "proyecto.md": PROYECTO });
    syncProject(lab, "Demo", false);
    const resultado = syncProject(lab, "Demo", true);
    expect(resultado.exitCode).toBe(0);
    expect(resultado.stdout).toContain("AGENTS.subagente.md:");
  });
});

describe("los comandos de la tabla", () => {
  it("C8: cada comando y cada bandera de la tabla existe en la tabla de comandos de la CLI", () => {
    scaffold({ "proyecto.md": PROYECTO });
    const texto = proyectado(SUBAGENT_AGENTS_PATH);
    const filas = [...texto.matchAll(/^\| `valmen ([^`]+)` \|/gm)].map((m) => (m[1] as string).split(/\s+/));

    expect(filas.length).toBe(SUBAGENT_COMMANDS.length);
    expect(SUBAGENT_COMMANDS.length).toBeGreaterThanOrEqual(9);
    for (const [comando, ...resto] of filas as [string, ...string[]][]) {
      expect(existeComando([comando]), `comando ${comando}`).toBe(true);
      const sub = resto[0] !== undefined && existeComando([comando, resto[0]]) ? resto[0] : undefined;
      const banderas = banderasDeRuta(comando, sub);
      for (const token of resto.filter((t) => t.startsWith("--"))) {
        const conocida = banderas.conValor.has(token) || banderas.booleanas.has(token);
        expect(conocida, `bandera ${token} de ${comando} ${sub ?? ""}`).toBe(true);
      }
    }
    const nombres = filas.map((fila) => fila.slice(0, 2).join(" "));
    for (const esperado of ["resume", "show", "validate", "transition", "delegation start", "delegation advance", "precheck", "gate", "secrets", "agent-decision"]) {
      expect(nombres.some((n) => n === esperado || n.startsWith(`${esperado} `)), esperado).toBe(true);
    }
  });
});

describe("el brief de subagente", () => {
  let entorno: EntornoOla;
  const ID = "FEATURE-ADAPTER-CORTO-20261129";

  beforeEach(() => {
    entorno = crearEntornoOla();
    writeFixtureTicket(entorno.root, {
      id: ID,
      workflowStatus: "approved",
      type: "FEATURE",
      module: "ADAPTER",
      plan: "- Paso 1.",
      criterios: "- [ ] C1\n      <!-- verify: manual -->",
    });
  });
  afterEach(() => entorno.limpiar());

  const brief = (): string =>
    renderBriefDeSubagente(armarBriefDeSubagente({ project: entorno.project(), ticketId: ID }));

  it("C9: cita AGENTS.subagente.md, tras «Skills a cargar», cuando el archivo existe", () => {
    escribir(join(entorno.root, SUBAGENT_AGENTS_PATH), "# corto\n");
    const texto = brief();
    const skills = texto.indexOf("Skills a cargar");
    const cita = texto.indexOf("AGENTS.subagente.md");

    expect(skills).toBeGreaterThanOrEqual(0);
    expect(cita).toBeGreaterThan(skills);
    expect(texto.slice(cita - 80, cita + 200)).toMatch(/AGENTS\.md/);
  });

  it("C10: sin el archivo el brief no lo nombra y es el mismo que con la línea quitada", () => {
    const sin = brief();
    expect(sin).not.toContain("AGENTS.subagente.md");

    escribir(join(entorno.root, SUBAGENT_AGENTS_PATH), "# corto\n");
    const con = brief();
    const sinLinea = con
      .split("\n")
      .filter((linea) => !linea.includes("AGENTS.subagente.md"))
      .join("\n");
    expect(sinLinea).toBe(sin);
  });
});

describe("este repositorio", () => {
  it("C11: su AGENTS.subagente.md coincide con lo que proyecta valmen sync", () => {
    const repo = process.cwd();
    const proyeccion = projectFiles(repo, loadProjectModel(repo, "ValmenHarness").name);
    const esperado = proyeccion.files.find((file) => file.path === SUBAGENT_AGENTS_PATH);

    expect(esperado).toBeDefined();
    expect(readFileSync(join(repo, SUBAGENT_AGENTS_PATH), "utf8")).toBe(esperado?.content);
    expect(proyeccion.subagentAgentsMd.exceeded).toBe(false);
  });
});

describe("regresiones", () => {
  it("C12: AGENTS.md se proyecta igual que antes y no incluye al corto", () => {
    scaffold({ "estandares-proceso.md": estandares(3), "proyecto.md": PROYECTO });
    const model = loadProjectModel(lab, "Demo");
    const agentsMd = proyectado("AGENTS.md");

    expect(agentsMd).toBe(projectAgentsMd(model));
    expect(agentsMd).toContain("## Flujo de trabajo");
    expect(agentsMd).not.toContain("valmen resume --id <ID>` |");
  });

  it("C13: sync sin --check sale con 0 aunque el corto pase del tope, con un aviso, y escribe el archivo", () => {
    scaffold(
      { "estandares-proceso.md": estandares(6), "proyecto.md": PROYECTO },
      "name: Demo\nsubagent-agents-budget: 1000\n",
    );
    const resultado = syncProject(lab, "Demo", false);

    expect(resultado.exitCode).toBe(0);
    expect(resultado.stdout).toMatch(/Aviso: AGENTS\.subagente\.md pasa del tope/);
    expect(resultado.stdout).toContain("tamaño de AGENTS.subagente.md");
    expect(readFileSync(join(lab, SUBAGENT_AGENTS_PATH), "utf8")).toContain("## Cómo se responde");
  });
});
