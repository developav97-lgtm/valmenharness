/**
 * Las transcripciones de Claude Code se parsean una vez por versión del archivo.
 *
 * `GET /api/timeline` tardaba 11–25 s en SaiOpenCloud: cada petición releía y
 * parseaba las ~670 transcripciones del proyecto (1,6 GB). Una transcripción que no
 * cambió —misma ruta, misma fecha de modificación, mismo tamaño— da el mismo
 * resultado, así que se guarda lo leído y la siguiente petición solo hace `stat`.
 *
 * Lo que tiene que seguir igual: un archivo que crece se relee, y la fusión de un
 * subagente en su madre no se acumula entre peticiones (el acumulado guardado no se
 * muta).
 */
import { appendFileSync, mkdtempSync, rmSync } from "node:fs";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:fs")>();
  return { ...real, readFileSync: vi.fn(real.readFileSync) };
});

import { leerSesionesDeClaude } from "../packages/server/src/claude.js";
import {
  escribirSesionDeClaude,
  llamada,
  mensajeDelAsistente,
  mensajeDelUsuario,
  texto,
} from "./helpers/claude.js";

const ROOT = "/Users/yo/Proyectos/SaiOpenCloud";
const TICKET = "IMPROVEMENT-POS-MENSAJE-ORDEN-NO-FACTURADA-20261005";
const SESION = "9d55ce3b-5c13-4e93-af45-77a4977bd5c6";

let home: string;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "valmen-claude-cache-"));
});

afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

function padre(): string[] {
  return [
    mensajeDelUsuario(`Trabaja el ticket ${TICKET}`, { cwd: ROOT }),
    ...mensajeDelAsistente(
      {
        id: "msg_padre_1",
        uso: { input: 2, creacion: 100, lectura: 1000, salida: 30 },
        bloques: [
          texto("Voy a moverlo."),
          llamada("toolu_padre_1", "mcp__valmen__mover_ticket", {
            id: TICKET,
            to: "analyzed",
          }),
        ],
      },
      { cwd: ROOT },
    ),
  ];
}

/** Un subagente sin escrituras propias: su gasto se funde en la madre. */
function subagente(): string[] {
  return [
    mensajeDelUsuario(`Explora el código para ${TICKET}`, { cwd: `${ROOT}/FrontEnd` }),
    ...mensajeDelAsistente(
      {
        id: "msg_sub_1",
        modelo: "claude-haiku-4-5",
        uso: { input: 5, creacion: 50, lectura: 500, salida: 20 },
        bloques: [
          texto("Busco."),
          llamada("toolu_sub_1", "mcp__valmen__buscar_memoria", { consulta: "orden" }),
        ],
      },
      { cwd: `${ROOT}/FrontEnd` },
    ),
  ];
}

/** Cuántas transcripciones se leyeron mientras corría `f`. */
function lecturasDeTranscripciones(f: () => unknown): number {
  const espia = vi.mocked(fs.readFileSync);
  espia.mockClear();
  f();
  return espia.mock.calls.filter(([ruta]) => String(ruta).endsWith(".jsonl")).length;
}

describe("caché de transcripciones de Claude Code", () => {
  it("la segunda lectura de una transcripción sin cambios no la vuelve a leer", () => {
    escribirSesionDeClaude(home, {
      root: ROOT,
      id: SESION,
      lineas: padre(),
      subagentes: [subagente()],
    });

    let primera: unknown;
    let segunda: unknown;
    const lecturasPrimera = lecturasDeTranscripciones(() => {
      primera = leerSesionesDeClaude(ROOT, { home });
    });
    const lecturasSegunda = lecturasDeTranscripciones(() => {
      segunda = leerSesionesDeClaude(ROOT, { home });
    });

    expect(lecturasPrimera).toBe(2);
    expect(lecturasSegunda).toBe(0);
    expect(segunda).toEqual(primera);
  });

  it("la fusión del subagente no se acumula entre lecturas", () => {
    escribirSesionDeClaude(home, {
      root: ROOT,
      id: SESION,
      lineas: padre(),
      subagentes: [subagente()],
    });

    for (let vuelta = 0; vuelta < 3; vuelta += 1) {
      const [sesion] = leerSesionesDeClaude(ROOT, { home, ticketId: TICKET });
      expect(sesion?.subagentes).toBe(1);
      expect(sesion?.mensajes).toBe(2);
      expect(sesion?.inputTokens).toBe(2 + 100 + (5 + 50));
      expect(sesion?.intervenciones).toBe(2);
    }
  });

  it("una transcripción que creció se relee", () => {
    const ruta = escribirSesionDeClaude(home, { root: ROOT, id: SESION, lineas: padre() });
    expect(leerSesionesDeClaude(ROOT, { home })[0]?.mensajes).toBe(1);

    const mas = mensajeDelAsistente(
      {
        id: "msg_padre_2",
        uso: { input: 1, creacion: 10, lectura: 100, salida: 5 },
        bloques: [texto("Listo.")],
      },
      { cwd: ROOT },
    );
    appendFileSync(ruta, `${mas.join("\n")}\n`, "utf8");

    expect(leerSesionesDeClaude(ROOT, { home })[0]?.mensajes).toBe(2);
  });

  it("un subagente nuevo invalida la lectura guardada de la sesión", () => {
    escribirSesionDeClaude(home, { root: ROOT, id: SESION, lineas: padre() });
    expect(leerSesionesDeClaude(ROOT, { home, ticketId: TICKET })[0]?.subagentes).toBe(0);

    escribirSesionDeClaude(home, {
      root: ROOT,
      id: SESION,
      lineas: padre(),
      subagentes: [subagente()],
    });
    const [sesion] = leerSesionesDeClaude(ROOT, { home, ticketId: TICKET });
    expect(sesion?.subagentes).toBe(1);
    expect(sesion?.mensajes).toBe(2);
  });
});
