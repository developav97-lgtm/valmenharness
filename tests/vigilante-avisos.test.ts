import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  crearAgrupadorDeAvisos,
  esRuidoDelRegistro,
} from "../packages/server/src/vigilante-avisos.js";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("filtro del vigilante", () => {
  it("C1: el lock no produce aviso", () => {
    expect(esRuidoDelRegistro(".valmen.lock")).toBe(true);
    expect(esRuidoDelRegistro("tickets/2026/X/.valmen.lock")).toBe(true);
  });
  it("C2: un temporal .<archivo>.<pid>.tmp no produce aviso", () => {
    expect(esRuidoDelRegistro(".ticket.md.4242.tmp")).toBe(true);
    expect(esRuidoDelRegistro("tickets/2026/X/.ticket.md.4242.tmp")).toBe(true);
  });
  it("C3: ticket.md sí produce aviso con su ruta", () => {
    expect(esRuidoDelRegistro("ticket.md")).toBe(false);
    expect(esRuidoDelRegistro("tickets/2026/X/ticket.md")).toBe(false);
    const emitir = vi.fn();
    const agrupador = crearAgrupadorDeAvisos(emitir, { intervaloMs: 1000 });
    agrupador.agregar("/r/ticket.md");
    expect(emitir).toHaveBeenCalledWith(["/r/ticket.md"]);
    agrupador.cerrar();
  });
});

describe("agrupador de avisos", () => {
  it("C4: una ráfaga de 3 s emite a lo sumo un aviso por segundo", () => {
    const emitir = vi.fn();
    const agrupador = crearAgrupadorDeAvisos(emitir, { intervaloMs: 1000 });
    for (let t = 0; t < 3000; t += 100) {
      agrupador.agregar(`/r/${t}.md`);
      vi.advanceTimersByTime(100);
    }
    // Primero inmediato + uno por segundo cerrado: nunca más de uno por intervalo.
    expect(emitir.mock.calls.length).toBeLessThanOrEqual(4);
    expect(emitir.mock.calls.length).toBeGreaterThanOrEqual(3);
    agrupador.cerrar();
  });
  it("C5: el último cambio se avisa al cerrarse el intervalo, con todas las rutas", () => {
    const emitir = vi.fn();
    const agrupador = crearAgrupadorDeAvisos(emitir, { intervaloMs: 1000 });
    agrupador.agregar("/r/a.md");
    agrupador.agregar("/r/b.md");
    agrupador.agregar("/r/c.md");
    expect(emitir).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(emitir).toHaveBeenCalledTimes(2);
    expect(emitir).toHaveBeenLastCalledWith(["/r/b.md", "/r/c.md"]);
    agrupador.cerrar();
  });
});
