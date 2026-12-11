/**
 * `valmen whoami` y la atribución de autorizaciones a esa persona
 * (FEATURE-CLI-WHOAMI-ATRIBUCION-20261129, R-OWN-001 y R-OWN-003).
 *
 * Todo corre por `run(argv)` sobre una raíz temporal. La identidad sale de un
 * `GIT_CONFIG_GLOBAL` propio de cada prueba, así que no depende del git de quien corre la suite.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { parseConfig, readPeople } from "../packages/adapter/src/index.js";
import { run } from "../packages/cli/src/main.js";
import { parseTicket } from "../packages/core/src/index.js";
import {
  findTicket,
  registrarDecisionDelAgente,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const TICKET = "FEATURE-WHOAMI-PRUEBA-20261210";
const FRASE = "Autorizo aprobar solos los planes de bajo riesgo de pos y de inventario";
const PALABRAS = "Corre el ticket completo y decide tú según tu recomendación";

let lab: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });

/** Fija el git global de la prueba: sin argumentos, sin identidad. */
function gitGlobal(identidad: { email?: string; name?: string } = {}): void {
  const lineas = ["[user]"];
  if (identidad.email !== undefined) lineas.push(`\temail = ${identidad.email}`);
  if (identidad.name !== undefined) lineas.push(`\tname = ${identidad.name}`);
  const archivo = join(lab, "gitconfig-global");
  writeFileSync(archivo, `${lineas.join("\n")}\n`, "utf8");
  vi.stubEnv("GIT_CONFIG_GLOBAL", archivo);
  vi.stubEnv("GIT_CONFIG_NOSYSTEM", "1");
}

function config(texto: string): void {
  mkdirSync(join(lab, ".valmen"), { recursive: true });
  writeFileSync(join(lab, ".valmen", "config.yaml"), texto, "utf8");
}

async function correr(
  ...argv: string[]
): Promise<{ codigo: number; stdout: string; stderr: string }> {
  let stdout = "";
  let stderr = "";
  const out = vi.spyOn(process.stdout, "write").mockImplementation((c: unknown) => {
    stdout += String(c);
    return true;
  });
  const err = vi.spyOn(process.stderr, "write").mockImplementation((c: unknown) => {
    stderr += String(c);
    return true;
  });
  try {
    const codigo = await run([...argv, "--root", lab, "--tickets-dir", "tickets"]);
    return { codigo, stdout, stderr };
  } finally {
    out.mockRestore();
    err.mockRestore();
  }
}

/** Los eventos de una acción del ticket. */
function eventos(accion: string): Record<string, unknown>[] {
  const u = findTicket(PATHS(), TICKET);
  return (parseTicket(u!.text).blocks.Eventos ?? []).filter((e) => e["action"] === accion);
}

function conDecisionPendiente(): void {
  writeFixtureTicket(lab, {
    id: TICKET,
    workflowStatus: "in_progress",
    type: "FEATURE",
    module: "WHOAMI",
  });
  registrarDecisionDelAgente({
    paths: PATHS(),
    ticketId: TICKET,
    pregunta: "¿Rango de fechas?",
    eleccion: "Mes actual",
    alternativas: ["Mes actual"],
    criterio: "el inventario documenta el mes corriente",
    fuente: "docs/x.md:1",
    reversion: "cambiar el filtro",
  });
}

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-whoami-"));
  vi.stubEnv("VALMEN_UNATTENDED", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(lab, { recursive: true, force: true });
});

describe("valmen whoami", () => {
  it("C1 correo: imprime la parte local de user.email en minúsculas", async () => {
    gitGlobal({ email: "Ana.Perez@Empresa.com", name: "Ana Pérez" });
    const r = await correr("whoami");
    expect(r.codigo).toBe(0);
    expect(r.stdout.trim()).toBe("ana.perez");
  });

  it("C2 people: imprime el slug del mapa cuando el correo de git está en él", async () => {
    gitGlobal({ email: "ana.perez@empresa.com" });
    config("people:\n  ana: ana.perez@empresa.com\n  luis: luis@empresa.com\n");
    const r = await correr("whoami");
    expect(r.codigo).toBe(0);
    expect(r.stdout.trim()).toBe("ana");
  });

  it("C3 nombre: imprime user.name normalizado cuando no hay correo", async () => {
    gitGlobal({ name: "Ángela María Pérez" });
    const r = await correr("whoami");
    expect(r.codigo).toBe(0);
    expect(r.stdout.trim()).toBe("angela-maria-perez");
  });

  it("C4 sin identidad: sale con código distinto de 0 y dice cómo configurar git", async () => {
    gitGlobal();
    const r = await correr("whoami");
    expect(r.codigo).not.toBe(0);
    expect(r.stdout).toBe("");
    expect(r.stderr).toContain("git config user.email");
    expect(r.stderr).toContain("people:");
  });

  it("C5 people inválido: un valor que no es texto falla con un mensaje claro", async () => {
    const mapa = parseConfig("people:\n  ana: [a, b]\n");
    expect(() => readPeople(mapa)).toThrow(/people/);
    expect(readPeople(parseConfig("modules:\n  x: y\n"))).toEqual({});
    expect(readPeople(parseConfig("people:\n  ana: ana@x.co\n"))).toEqual({
      "ana@x.co": "ana",
    });
    gitGlobal({ email: "ana@x.co" });
    config("people:\n  ana: [a, b]\n");
    const r = await correr("whoami");
    expect(r.codigo).not.toBe(0);
    expect(r.stderr).toContain("people");
  });
});

describe("atribución a la persona de whoami", () => {
  it("C6 ratify: con --quote y sin --actor atribuye la ratificación a whoami", async () => {
    gitGlobal({ email: "ana.perez@empresa.com" });
    conDecisionPendiente();
    const r = await correr("ratify", "--id", TICKET, "--quote", "Ratifico lo decidido");
    expect(r.codigo).toBe(0);
    const [evento] = eventos("agent-decisions-ratified");
    expect(String(evento?.["detail"] ?? evento?.["details"] ?? JSON.stringify(evento))).toContain(
      '"actor":"ana.perez"',
    );
  });

  it("C7 grant: delegation grant sin --actor atribuye la delegación a whoami", async () => {
    gitGlobal({ email: "ana.perez@empresa.com" });
    writeFixtureTicket(lab, { id: TICKET, workflowStatus: "approved", type: "FEATURE", module: "WHOAMI" });
    const r = await correr("delegation", "grant", "--tickets", TICKET, "--quote", PALABRAS);
    expect(r.codigo).toBe(0);
    const id = /DEL-\d{8}-\d{3}/.exec(r.stdout)?.[0];
    expect(id).toBeDefined();
    const linea = readFileSync(join(lab, ".valmen", "delegations", `${id}.jsonl`), "utf8");
    expect(JSON.parse(linea.split("\n")[0] as string).actor).toBe("ana.perez");
  });

  it("C8 qa-authorize: create sin --actor atribuye la autorización a whoami", async () => {
    gitGlobal({ email: "ana.perez@empresa.com" });
    const r = await correr(
      "qa-authorize",
      "create",
      "--quote",
      FRASE,
      "--types",
      "BUGFIX",
      "--modules",
      "pos",
    );
    expect(r.codigo).toBe(0);
    expect(r.stdout).toContain("creada por ana.perez");
  });

  it("C9 approval-authorize: create sin --actor atribuye la autorización a whoami", async () => {
    gitGlobal({ email: "ana.perez@empresa.com" });
    const r = await correr(
      "approval-authorize",
      "create",
      "--quote",
      FRASE,
      "--types",
      "BUGFIX",
      "--modules",
      "pos",
    );
    expect(r.codigo).toBe(0);
    const lista = await correr("approval-authorize", "list");
    expect(lista.stdout).toContain("ana.perez");
  });

  it("C10 actor explícito: --actor gana sobre whoami en ratify", async () => {
    gitGlobal({ email: "ana.perez@empresa.com" });
    conDecisionPendiente();
    const r = await correr(
      "ratify",
      "--id",
      TICKET,
      "--actor",
      "Juan Andrade",
      "--quote",
      "Ratifico lo decidido",
    );
    expect(r.codigo).toBe(0);
    const [evento] = eventos("agent-decisions-ratified");
    const texto = JSON.stringify(evento);
    expect(texto).toContain("Juan Andrade");
    expect(texto).not.toContain("ana.perez");
  });

  it("C11 sin identidad grant: delegation grant sigue atribuyendo a «PO»", async () => {
    gitGlobal();
    writeFixtureTicket(lab, { id: TICKET, workflowStatus: "approved", type: "FEATURE", module: "WHOAMI" });
    const r = await correr("delegation", "grant", "--tickets", TICKET, "--quote", PALABRAS);
    expect(r.codigo).toBe(0);
    const id = /DEL-\d{8}-\d{3}/.exec(r.stdout)?.[0];
    const linea = readFileSync(join(lab, ".valmen", "delegations", `${id}.jsonl`), "utf8");
    expect(JSON.parse(linea.split("\n")[0] as string).actor).toBe("PO");
  });

  it("C12 ratify lista: sin --actor ni --quote sigue listando lo pendiente", async () => {
    gitGlobal({ email: "ana.perez@empresa.com" });
    conDecisionPendiente();
    const r = await correr("ratify", "--id", TICKET);
    expect(r.codigo).toBe(0);
    expect(r.stdout).toContain(`${TICKET}: 1 por ratificar`);
    expect(eventos("agent-decisions-ratified")).toHaveLength(0);
  });
});
