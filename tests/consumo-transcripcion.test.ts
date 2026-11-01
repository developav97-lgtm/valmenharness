/**
 * El consumo de un subagente leído de su transcripción, con un solo `total_tokens`.
 *
 * Un subagente de Claude Code deja su gasto en `<madre>/subagents/agent-<id>.jsonl`, y
 * escribirlo a mano en `add-ai-usage` dejaba cada total con una fórmula distinta
 * (unos sin la caché leída, otros con ella). Lo que se afirma:
 *
 * 1. **R-CON-001.** `add-ai-usage --transcript|--subagent-id` y `registrar_consumo_ia`
 *    con `transcripcion` leen la transcripción: suman por `message.id` (una sola vez),
 *    descartan `<synthetic>` y las líneas cortadas, y derivan origen, referencia, modelo
 *    y notas.
 * 2. **R-CON-002.** El total es entrada + escritura de caché + lectura de caché + salida
 *    (+ razonamiento), sea cual sea el origen: la transcripción, la foto de un subagente
 *    de Claude o la de una sesión de Codex.
 *
 * Los números se suman a mano: el subagente tiene dos mensajes únicos (el primero repetido
 * en tres líneas), dos modelos, una línea cortada y un mensaje `<synthetic>` con gasto que
 * no debe contar.
 */
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { run } from "../packages/cli/src/main.js";
import { parseTicket } from "../packages/core/src/index.js";
import { addAiUsage } from "../packages/engine/src/append.js";
import { callTool } from "../packages/mcp/src/tools.js";
import type { ToolContext } from "../packages/mcp/src/tools.js";
import { pathsFor } from "../packages/mcp/src/main.js";
import { guardarFotoEnTicket } from "../packages/server/src/timeline.js";
import {
  escribirSesionDeClaude,
  llamada,
  mensajeDelAsistente,
  mensajeDelUsuario,
  texto,
} from "./helpers/claude.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

/** Los campos que dos entradas del mismo subagente deben repetir. */
const CAMPOS_DE_LA_ENTRADA = [
  "source",
  "session_reference",
  "model",
  "input_tokens",
  "output_tokens",
  "total_tokens",
  "notes",
  "confidence",
];

const TICKET = "IMPROVEMENT-POS-MENSAJE-ORDEN-NO-FACTURADA-20261005";
const OTRO = "BUGFIX-RESTAURANTE-BONIFICADO-DESMARQUE-20261005";
const MADRE = "9d55ce3b-5c13-4e93-af45-77a4977bd5c6";
const REFERENCIA = `${MADRE}/agent-a0`;

let lab: string;
let home: string;

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-transcripcion-"));
  home = mkdtempSync(join(tmpdir(), "valmen-transcripcion-home-"));
  vi.stubEnv("HOME", home);
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(lab, { recursive: true, force: true });
  rmSync(home, { recursive: true, force: true });
});

/**
 * Las líneas de un subagente que mueve `ticket`: sonnet (5/50/500/20) en tres líneas
 * del mismo mensaje, haiku (7/70/700/10), una línea cortada y un `<synthetic>` con
 * gasto que no cuenta. Suma: entrada 12, escritura 120, lectura 1200, salida 30.
 */
function lineasDeSubagente(ticket: string): string[] {
  return [
    mensajeDelUsuario(`Trabaja ${ticket}`, {
      cwd: lab,
      timestamp: "2026-10-05T10:00:00.000Z",
    }),
    ...mensajeDelAsistente(
      {
        id: "msg_a",
        uso: { input: 5, creacion: 50, lectura: 500, salida: 20 },
        bloques: [
          texto("Lo muevo."),
          llamada("t1", "mcp__valmen__mover_ticket", { id: ticket, to: "analyzed" }),
          texto("Listo."),
        ],
      },
      { cwd: lab, timestamp: "2026-10-05T10:05:00.000Z" },
    ),
    '{"type":"assistant","message":{"id":"msg_cortado","usage":{"input_tok',
    ...mensajeDelAsistente(
      {
        id: "msg_b",
        modelo: "claude-haiku-4-5",
        uso: { input: 7, creacion: 70, lectura: 700, salida: 10 },
        bloques: [texto("Revisado.")],
      },
      { cwd: lab, timestamp: "2026-10-05T10:06:00.000Z" },
    ),
    ...mensajeDelAsistente(
      {
        id: "msg_sintetico",
        modelo: "<synthetic>",
        uso: { input: 9999, creacion: 9999, lectura: 9999, salida: 9999 },
        bloques: [texto("API Error")],
      },
      { cwd: lab, timestamp: "2026-10-05T10:07:00.000Z" },
    ),
  ];
}

/** La madre que orquesta dos tickets (sin números propios para ninguno) y su subagente a0. */
function escribirCorrida(): string {
  const ruta = escribirSesionDeClaude(home, {
    root: lab,
    id: MADRE,
    lineas: [
      mensajeDelUsuario("Orquesta la corrida", { cwd: lab }),
      ...mensajeDelAsistente(
        {
          id: "msg_madre",
          uso: { input: 10, creacion: 1000, lectura: 50_000, salida: 400 },
          bloques: [
            llamada("tm1", "mcp__valmen__mover_ticket", { id: TICKET, to: "analyzed" }),
            llamada("tm2", "mcp__valmen__mover_ticket", { id: OTRO, to: "analyzed" }),
          ],
        },
        { cwd: lab },
      ),
    ],
    subagentes: [lineasDeSubagente(TICKET)],
  });
  return join(dirname(ruta), MADRE, "subagents", "agent-a0.jsonl");
}

function ticket(raiz: string, id: string = TICKET): void {
  writeFixtureTicket(raiz, {
    id,
    type: id.split("-")[0] as string,
    module: id.split("-")[1] as string,
  });
}

function consumo(raiz: string, id: string = TICKET): Record<string, unknown>[] {
  const ruta = join(raiz, "tickets", id.split("-").pop()!.slice(0, 4), id, "ticket.md");
  return (parseTicket(readFileSync(ruta, "utf8")).blocks["Consumo de IA"] ?? []) as Record<
    string,
    unknown
  >[];
}

/** `node:sqlite`, o `null` si esta versión de Node no lo trae. */
function sqliteDeNode(): typeof import("node:sqlite") | null {
  try {
    return createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");
  } catch {
    return null;
  }
}

/** Corre el CLI con la salida capturada. */
async function correr(
  argv: readonly string[],
): Promise<{ codigo: number; stdout: string; stderr: string }> {
  let stdout = "";
  let stderr = "";
  const espiaOut = vi
    .spyOn(process.stdout, "write")
    .mockImplementation((chunk: unknown) => {
      stdout += String(chunk);
      return true;
    });
  const espiaErr = vi
    .spyOn(process.stderr, "write")
    .mockImplementation((chunk: unknown) => {
      stderr += String(chunk);
      return true;
    });
  try {
    const codigo = await run(argv);
    return { codigo, stdout, stderr };
  } finally {
    espiaOut.mockRestore();
    espiaErr.mockRestore();
  }
}

const cli = (raiz: string, ...resto: string[]) =>
  correr([
    "add-ai-usage",
    "--root",
    raiz,
    "--id",
    TICKET,
    "--confidence",
    "high",
    ...resto,
  ]);

/** La entrada que deja `--transcript` sobre la transcripción del subagente. */
async function entradaDeTranscripcion(): Promise<Record<string, unknown>> {
  const subagente = escribirCorrida();
  ticket(lab);
  const { codigo, stderr } = await cli(lab, "--transcript", subagente);
  expect(codigo, stderr).toBe(0);
  const entradas = consumo(lab);
  expect(entradas).toHaveLength(1);
  return entradas[0] as Record<string, unknown>;
}

describe("add-ai-usage lee la transcripción de un subagente (R-CON-001)", () => {
  it("C1: input_tokens es la entrada sin caché más la escritura de caché de los mensajes únicos", async () => {
    // 5 + 7 de entrada y 50 + 70 de escritura; el repetido y el sintético no suman.
    expect((await entradaDeTranscripcion())["input_tokens"]).toBe(132);
  });

  it("C2: output_tokens es la salida de los mensajes únicos", async () => {
    expect((await entradaDeTranscripcion())["output_tokens"]).toBe(30);
  });

  it("C3: un message.id repetido en varias líneas suma una sola vez", async () => {
    // msg_a ocupa tres líneas: si sumara por línea, la salida sería 3 x 20 + 10.
    const entrada = await entradaDeTranscripcion();
    expect(entrada["output_tokens"]).not.toBe(70);
    expect(entrada["output_tokens"]).toBe(30);
  });

  it("C4: las notes traen los cuatro números de cada modelo", async () => {
    const notas = String((await entradaDeTranscripcion())["notes"]);
    expect(notas).toContain(
      "claude-sonnet-5-5: entrada 5, escritura de caché 50, lectura de caché 500, salida 20",
    );
    expect(notas).toContain(
      "claude-haiku-4-5: entrada 7, escritura de caché 70, lectura de caché 700, salida 10",
    );
    expect(notas).not.toContain("synthetic");
    expect(notas).toContain("El total incluye la caché leída.");
  });

  it("C5: el model es anthropic/<modelo> del que más salida produjo", async () => {
    expect((await entradaDeTranscripcion())["model"]).toBe("anthropic/claude-sonnet-5-5");
  });

  it("C6: el source es claude:<madre>/agent-<id>", async () => {
    expect((await entradaDeTranscripcion())["source"]).toBe(`claude:${REFERENCIA}`);
  });

  it("C7: el session_reference es <madre>/agent-<id>", async () => {
    expect((await entradaDeTranscripcion())["session_reference"]).toBe(REFERENCIA);
  });

  it("C8: --subagent-id escribe la misma entrada que --transcript", async () => {
    const porRuta = await entradaDeTranscripcion();

    const otra = mkdtempSync(join(tmpdir(), "valmen-transcripcion-otra-"));
    try {
      ticket(otra);
      for (const id of ["a0", "agent-a0"]) {
        const { codigo, stderr } = await cli(otra, "--subagent-id", id);
        expect(codigo, stderr).toBe(0);
      }
      const entradas = consumo(otra);
      expect(entradas).toHaveLength(2);
      for (const entrada of entradas) {
        for (const campo of CAMPOS_DE_LA_ENTRADA) {
          expect(entrada[campo], campo).toEqual(porRuta[campo]);
        }
      }
    } finally {
      rmSync(otra, { recursive: true, force: true });
    }
  });

  it("C9: --transcript con una ruta que no es la de un subagente falla sin agregar entradas", async () => {
    const subagente = escribirCorrida();
    ticket(lab);
    const madre = join(dirname(dirname(dirname(subagente))), `${MADRE}.jsonl`);
    const suelto = join(lab, "agent-a0.jsonl");
    writeFileSync(suelto, lineasDeSubagente(TICKET).join("\n"), "utf8");

    for (const ruta of [
      madre,
      suelto,
      join(lab, "no-existe", "subagents", "agent-a9.jsonl"),
    ]) {
      const { codigo, stderr } = await cli(lab, "--transcript", ruta);
      expect(codigo, ruta).not.toBe(0);
      expect(stderr).toContain("subagente");
    }
    expect(consumo(lab)).toEqual([]);
  });

  it("C10: --transcript con una bandera de números falla sin agregar entradas", async () => {
    const subagente = escribirCorrida();
    ticket(lab);
    const banderas: string[][] = [
      ["--source", `claude:${REFERENCIA}`],
      ["--session-reference", REFERENCIA],
      ["--input-tokens", "1"],
      ["--output-tokens", "1"],
      ["--total-tokens", "1"],
      ["--estimated-cost-usd", "1.5"],
    ];
    for (const bandera of banderas) {
      const { codigo, stderr } = await cli(lab, "--transcript", subagente, ...bandera);
      expect(codigo, bandera[0]).not.toBe(0);
      expect(stderr).toContain(String(bandera[0]).replace(/^--/, ""));
    }
    expect(consumo(lab)).toEqual([]);
  });

  it("C11: una transcripción cuyo agent ya tiene números en otro ticket se rechaza (R-CTRL-005)", async () => {
    const subagente = escribirCorrida();
    ticket(lab);
    ticket(lab, OTRO);
    addAiUsage({
      paths: pathsFor(lab),
      ticketId: OTRO,
      confidence: "high",
      transcript: subagente,
    });

    const { codigo, stderr } = await cli(lab, "--transcript", subagente);

    expect(codigo).not.toBe(0);
    expect(stderr).toContain(
      `La sesión «${REFERENCIA}» ya tiene números de consumo en ${OTRO}`,
    );
    expect(consumo(lab)).toEqual([]);
  });

  it("C12: registrar_consumo_ia con transcripcion escribe la misma entrada que add-ai-usage --transcript", async () => {
    const porCli = await entradaDeTranscripcion();
    const subagente = join(
      home,
      ".claude",
      "projects",
      readdirCarpeta(),
      MADRE,
      "subagents",
      "agent-a0.jsonl",
    );

    const otra = mkdtempSync(join(tmpdir(), "valmen-transcripcion-mcp-"));
    try {
      ticket(otra);
      const contexto: ToolContext = { paths: pathsFor(otra), credentialsFile: undefined };
      const resultado = await callTool(contexto, "registrar_consumo_ia", {
        id: TICKET,
        confidence: "high",
        transcripcion: subagente,
      });
      expect(resultado.isError, resultado.text).toBe(false);

      const [entrada] = consumo(otra);
      for (const campo of CAMPOS_DE_LA_ENTRADA) {
        expect(entrada?.[campo], campo).toEqual(porCli[campo]);
      }
    } finally {
      rmSync(otra, { recursive: true, force: true });
    }
  });
});

/** El nombre de la única carpeta de proyecto del HOME temporal. */
function readdirCarpeta(): string {
  return readdirSync(join(home, ".claude", "projects"))[0] as string;
}

describe("el total_tokens es uno solo (R-CON-002)", () => {
  it("C13: el total de la entrada leída de la transcripción es la suma de sus cuatro números", async () => {
    const entrada = await entradaDeTranscripcion();
    // entrada 12 + escritura 120 + lectura 1200 + salida 30.
    expect(entrada["total_tokens"]).toBe(1362);
    expect(entrada["total_tokens"]).toBe(
      (entrada["input_tokens"] as number) + (entrada["output_tokens"] as number) + 1200,
    );
  });

  it("C14: la foto del cierre de un subagente de Claude incluye su lectura de caché", () => {
    escribirCorrida();
    ticket(lab);

    guardarFotoEnTicket({ root: lab, ticketsDir: "tickets" }, TICKET, { home });

    const propia = consumo(lab).find((e) => e["session_reference"] === REFERENCIA);
    expect(propia?.["input_tokens"]).toBe(132);
    expect(propia?.["output_tokens"]).toBe(30);
    expect(propia?.["total_tokens"]).toBe(1362);
  });

  it("C15: la foto de una transcripción deja el mismo total que add-ai-usage --transcript", async () => {
    const subagente = escribirCorrida();
    ticket(lab);
    guardarFotoEnTicket({ root: lab, ticketsDir: "tickets" }, TICKET, { home });
    const foto = consumo(lab).find((e) => e["session_reference"] === REFERENCIA);

    const otra = mkdtempSync(join(tmpdir(), "valmen-transcripcion-cli-"));
    try {
      ticket(otra);
      const { codigo, stderr } = await cli(otra, "--transcript", subagente);
      expect(codigo, stderr).toBe(0);
      expect(foto?.["total_tokens"]).toBe(consumo(otra)[0]?.["total_tokens"]);
    } finally {
      rmSync(otra, { recursive: true, force: true });
    }
  });

  it("C16: la foto del cierre de un origen que no es Claude incluye la caché leída", () => {
    // Una sesión de Codex llega a la foto sin modelo y la foto la descarta
    // (`guardarFotoEnTicket` omite lo que no se puede atribuir), así que la fórmula
    // de ese origen se prueba con el que sí escribe entrada: la base de opencode, que
    // también separa la caché leída. 3000 de entrada, 5000 de caché, 100 de salida
    // y 50 de razonamiento.
    const modulo = sqliteDeNode();
    if (modulo === null) return;
    ticket(lab);
    const directorio = join(home, ".local", "share", "opencode");
    mkdirSync(directorio, { recursive: true });
    const db = new modulo.DatabaseSync(join(directorio, "opencode.db"));
    db.exec(`
      CREATE TABLE session (
        id text PRIMARY KEY, title text, directory text, cost real,
        tokens_input integer, tokens_output integer, tokens_reasoning integer,
        tokens_cache_read integer, agent text, model text, time_created integer
      );
      CREATE TABLE message (id text PRIMARY KEY, session_id text, time_created integer, data text);
      CREATE TABLE part (
        id text PRIMARY KEY, message_id text, session_id text, time_created integer, data text
      );
    `);
    db.prepare("INSERT INTO session VALUES (?,?,?,?,?,?,?,?,?,?,?)").run(
      "ses_opencode",
      `Ticket: ${TICKET}`,
      lab,
      0.5,
      3000,
      100,
      50,
      5000,
      "build",
      "deepseek-v4.1-flash",
      1_700_000_000_000,
    );
    db.prepare("INSERT INTO message VALUES (?,?,?,?)").run(
      "m1",
      "ses_opencode",
      1_700_000_001_000,
      JSON.stringify({
        role: "assistant",
        agent: "build",
        providerID: "opencode-go",
        modelID: "deepseek-v4.1-flash",
        cost: 0.5,
      }),
    );
    db.prepare("INSERT INTO part VALUES (?,?,?,?,?)").run(
      "part_1",
      "m1",
      "ses_opencode",
      1_700_000_001_000,
      JSON.stringify({
        type: "tool",
        tool: "valmen_cerrar_ticket",
        state: { status: "completed", time: { start: 1 }, input: { id: TICKET } },
      }),
    );
    db.close();

    guardarFotoEnTicket({ root: lab, ticketsDir: "tickets" }, TICKET, { home });

    const [entrada] = consumo(lab);
    expect(entrada?.["session_reference"]).toBe("ses_opencode");
    expect(entrada?.["input_tokens"]).toBe(3000);
    // 3000 de entrada + 5000 de caché leída + 100 de salida + 50 de razonamiento.
    expect(entrada?.["total_tokens"]).toBe(8150);
  });
});

describe("add-ai-usage sin transcripción (regresión)", () => {
  it("C17: sin --transcript ni --subagent-id, add-ai-usage sin --source sigue fallando", async () => {
    ticket(lab);

    const { codigo, stderr } = await cli(lab, "--input-tokens", "10");

    expect(codigo).not.toBe(0);
    expect(stderr).toContain("add-ai-usage requiere --source.");
    expect(consumo(lab)).toEqual([]);
  });
});
