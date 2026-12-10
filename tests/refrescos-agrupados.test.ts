/**
 * La interfaz agrupa los avisos de cambio y no consulta con la pestaña oculta.
 *
 * Cada aviso SSE disparaba `marcarPendientes()` al instante: diez avisos en un
 * segundo eran diez rondas de consultas de contadores, y una pestaña oculta
 * consultaba igual. Se ejecuta el módulo real con temporizadores falsos y una
 * visibilidad inyectada; una ronda se cuenta por las consultas a `/api/standards`
 * (la primera de `marcarPendientes`) y un repintado por la lectura del ticket.
 */
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { readTicket } from "../packages/engine/src/index.js";
import { ejecutarInterfaz } from "../scripts/verificar-interfaz.mjs";

const RAIZ = join(import.meta.dirname, "..");
const HTML = join(RAIZ, "packages", "server", "web", "index.html");
const ID = "FEATURE-UI-BANDA-FASES-20260929";
const ticket = readTicket({ root: RAIZ, ticketsDir: "tickets" }, ID);
if (ticket === null) throw new Error(`Falta el ticket de prueba ${ID}`);

type Entorno = typeof globalThis & {
  pruebaRefrescos: {
    eventos: { onmessage: (mensaje: { data: string }) => void };
    visibilidad: Array<() => void>;
  };
  document: { visibilityState: string };
};

async function montar(visibilidadInicial: "visible" | "hidden" = "visible") {
  const temporal = mkdtempSync(join(tmpdir(), "valmen-refrescos-"));
  const html = join(temporal, "index.html");
  const entorno = globalThis as Entorno;
  const llamadas: string[] = [];
  writeFileSync(
    html,
    readFileSync(HTML, "utf8").replace(
      '<script type="module">',
      `<script type="module">
        document.visibilityState = ${JSON.stringify(visibilidadInicial)};
        globalThis.pruebaRefrescos = { visibilidad: [] };
        document.addEventListener = (tipo, accion) => {
          if (tipo === "visibilitychange") globalThis.pruebaRefrescos.visibilidad.push(accion);
        };
        const TransporteDePrueba = globalThis.EventSource;
        globalThis.EventSource = class extends TransporteDePrueba {
          constructor(...args) {
            super(...args);
            globalThis.pruebaRefrescos.eventos = this;
          }
        };
      `,
    ),
  );
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    await ejecutarInterfaz(html, {
      hash: `#/ticket/${ID}`,
      respuesta: (ruta) => {
        llamadas.push(ruta);
        const url = new URL(ruta, "http://localhost");
        if (url.pathname === "/api/ticket/fases") return { ticket: ID, fases: [] };
        if (url.pathname === `/api/tickets/${ID}/gates`) {
          return { gates: [], decisions: [], corrections: [], transitions: null };
        }
        if (url.pathname === `/api/tickets/${ID}`) return ticket;
        if (url.pathname === "/api/timeline") return { available: false };
        if (url.pathname === "/api/health") return { root: RAIZ };
        if (url.pathname === "/api/standards") return { proposals: [] };
        if (url.pathname === "/api/tickets") return { tickets: [] };
        return {};
      },
    });
  } finally {
    unlinkSync(html);
    rmdirSync(temporal);
  }
  const contar = (ruta: string) => llamadas.filter((r) => r === ruta).length;
  const esperar = async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
    for (let i = 0; i < 10; i += 1) await new Promise<void>((r) => setImmediate(r));
  };
  return {
    rondas: () => contar("/api/standards"),
    repintados: () => contar(`/api/tickets/${ID}`),
    esperar,
    avisar: () =>
      entorno.pruebaRefrescos.eventos.onmessage({
        data: JSON.stringify({ paths: [`tickets/2026/${ID}/ticket.md`] }),
      }),
    cambiarVisibilidad: (estado: "visible" | "hidden") => {
      entorno.document.visibilityState = estado;
      for (const oyente of entorno.pruebaRefrescos.visibilidad) oyente();
    },
  };
}

describe("refrescos agrupados por avisos de cambio", () => {
  it("C1: diez avisos en un segundo producen una sola ronda de consultas", async () => {
    try {
      const vivo = await montar();
      const antes = vivo.rondas();
      for (let i = 0; i < 10; i += 1) {
        vivo.avisar();
        await vivo.esperar(100);
      }
      await vivo.esperar(400);
      expect(vivo.rondas() - antes).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("C2: diez avisos en un segundo producen un solo repintado de la vista", async () => {
    try {
      const vivo = await montar();
      const antes = vivo.repintados();
      for (let i = 0; i < 10; i += 1) {
        vivo.avisar();
        await vivo.esperar(100);
      }
      await vivo.esperar(400);
      expect(vivo.repintados() - antes).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("C3: con la pestaña oculta un aviso no dispara ninguna consulta", async () => {
    try {
      const vivo = await montar("hidden");
      const rondas = vivo.rondas();
      const repintados = vivo.repintados();
      vivo.avisar();
      await vivo.esperar(1000);
      expect(vivo.rondas()).toBe(rondas);
      expect(vivo.repintados()).toBe(repintados);
    } finally {
      vi.useRealTimers();
    }
  });

  it("C4: al volver a ser visible con avisos acumulados se hace una sola ronda", async () => {
    try {
      const vivo = await montar("hidden");
      const antes = vivo.rondas();
      for (let i = 0; i < 5; i += 1) vivo.avisar();
      await vivo.esperar(1000);
      vivo.cambiarVisibilidad("visible");
      await vivo.esperar(400);
      expect(vivo.rondas() - antes).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("C5: al volver a ser visible sin avisos acumulados no se consulta nada", async () => {
    try {
      const vivo = await montar("hidden");
      const rondas = vivo.rondas();
      const repintados = vivo.repintados();
      vivo.cambiarVisibilidad("visible");
      await vivo.esperar(1000);
      expect(vivo.rondas()).toBe(rondas);
      expect(vivo.repintados()).toBe(repintados);
    } finally {
      vi.useRealTimers();
    }
  });

  it("C6: con la pestaña visible el repintado espera el margen de 300 ms", async () => {
    try {
      const vivo = await montar();
      const antes = vivo.repintados();
      vivo.avisar();
      await vivo.esperar(299);
      expect(vivo.repintados()).toBe(antes);
      await vivo.esperar(1);
      expect(vivo.repintados()).toBe(antes + 1);
    } finally {
      vi.useRealTimers();
    }
  });
});
