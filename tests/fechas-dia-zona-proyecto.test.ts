/**
 * Las fechas de día del registro salen con el `time-zone` del proyecto (R-FEC-001), y los
 * instantes no cambian de formato (R-FEC-002).
 *
 * El caso que lo originó: a las 20:30 en Bogotá ya es el día siguiente en UTC, y el registro
 * conservaba tres relojes a la vez —UTC en los ids y los recibos, la zona de la máquina en los
 * eventos y `created`, la del proyecto solo en la jornada—, de modo que el mismo momento quedaba
 * con dos días distintos y el cupo diario de las autorizaciones se reiniciaba a las 19:00 locales.
 *
 * La máquina de pruebas se pone en una zona que no es ni Bogotá ni UTC (Auckland, UTC+13): así
 * ningún reloj «de casualidad» coincide con el del proyecto y cada sitio que lea el reloj equivocado
 * se ve en rojo en cualquier máquina.
 */
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { parseTicket } from "../packages/core/src/index.js";
import { statusDelegated } from "../packages/cli/src/delegation.js";
import {
  addEvidence,
  cupoRestante,
  cupoRestanteDeAprobacion,
  crearAutorizacion,
  crearAutorizacionDeAprobacion,
  createTicket,
  finishDelegation,
  grantDelegation,
  registrarUsoDeCupo,
  registrarUsoDeCupoDeAprobacion,
  transition,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { fechaLocal } from "../packages/engine/src/discovery.js";
import { runGate } from "../packages/engine/src/gate.js";
import { listLearnings } from "../packages/engine/src/learnings.js";
import { saveLearning } from "../packages/engine/src/memory.js";
import { listProposals, proposeStandard } from "../packages/engine/src/standards.js";
import type { JevEvaluation } from "../packages/gate-jev/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

/** 2026-11-01T20:30−05:00: en UTC ya es el 2 de noviembre. */
const AHORA = new Date("2026-11-02T01:30:00.000Z");
const AHORA_ISO = "2026-11-02T01:30:00.000Z";
/** 18:00 en Bogotá del 1 de noviembre: el mismo día local que `AHORA`, otro día en UTC. */
const USO_ANTERIOR = new Date("2026-11-01T23:00:00.000Z");
const TICKET = "BUGFIX-POS-FILTRO-ORDENES-20261101";
const FRASE = "Autorizo a la política por defecto a decidir los planes de bajo riesgo";

let zonaDeLaMaquina: string | undefined;
let lab: string;

beforeAll(() => {
  zonaDeLaMaquina = process.env["TZ"];
  process.env["TZ"] = "Pacific/Auckland";
});

afterAll(() => {
  if (zonaDeLaMaquina === undefined) delete process.env["TZ"];
  else process.env["TZ"] = zonaDeLaMaquina;
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

/** Un proyecto temporal, con la zona dada o sin la clave `time-zone`. */
function proyecto(zona: string | null): RegistryPaths {
  lab = mkdtempSync(join(tmpdir(), "valmen-fechas-"));
  mkdirSync(join(lab, ".valmen"), { recursive: true });
  writeFileSync(
    join(lab, ".valmen", "config.yaml"),
    ["name: Demo", ...(zona === null ? [] : [`time-zone: ${zona}`]), ""].join("\n"),
    "utf8",
  );
  return { root: lab, ticketsDir: "tickets" };
}

function evento(paths: RegistryPaths, id: string = TICKET): Record<string, unknown> {
  const ruta = join(paths.root, "tickets", id.slice(-8, -4), id, "ticket.md");
  const eventos = parseTicket(readFileSync(ruta, "utf8")).blocks.Eventos ?? [];
  return eventos[eventos.length - 1] as Record<string, unknown>;
}

/** Un evaluador simulado que responde toda proposición con el mismo valor. */
function evaluador(
  valor: number,
): typeof import("../packages/gate-jev/src/index.js").evaluateWithJev {
  return (async (options: { propositions?: readonly { id: string }[] }) => {
    const answers = (options?.propositions ?? []).map((proposicion) =>
      proposicion.id === "clasificacion"
        ? {
            id: proposicion.id,
            kind: "choice" as const,
            choice: "completo",
            confidence: 0.95,
          }
        : { id: proposicion.id, kind: "noul" as const, value: valor },
    );
    return {
      answers,
      model: { provider: "openrouter", model: "typesafe/jev-1.13", resolvedVersion: "x" },
      usage: { inputTokens: 100, outputTokens: 10, costUsd: 0.00001 },
      latencyMs: 100,
    } as JevEvaluation;
  }) as unknown as typeof import("../packages/gate-jev/src/index.js").evaluateWithJev;
}

const transicionar = (paths: RegistryPaths): void => {
  writeFixtureTicket(paths.root, { id: TICKET, workflowStatus: "approved" });
  transition({
    paths,
    ticketId: TICKET,
    entity: "ticket",
    to: "in_progress",
    now: () => AHORA,
  });
};

/**
 * R-FEC-001: cada sitio que escribe una fecha de día, con la zona de Bogotá y el reloj en
 * `2026-11-02T01:30:00Z`, dice `2026-11-01` / `20261101`.
 */
const SITIOS: readonly {
  readonly criterio: string;
  readonly nombre: string;
  readonly valor: (paths: RegistryPaths) => Promise<string> | string;
  readonly esperado: string;
}[] = [
  {
    criterio: "C1",
    nombre: "fechaLocal",
    valor: (p) => fechaLocal(p.root, AHORA),
    esperado: "2026-11-01",
  },
  {
    criterio: "C3",
    nombre: "evento de una transición de ticket",
    valor: (p) => {
      transicionar(p);
      return String(evento(p)["date"]);
    },
    esperado: "2026-11-01",
  },
  {
    criterio: "C4",
    nombre: "entrada de evidencia anexada",
    valor: (p) => {
      writeFixtureTicket(p.root, { id: TICKET, workflowStatus: "in_progress" });
      addEvidence({
        paths: p,
        ticketId: TICKET,
        kind: "test",
        description: "prueba",
        now: () => AHORA,
      });
      const ruta = join(p.root, "tickets", "2026", TICKET, "ticket.md");
      const bloque = parseTicket(readFileSync(ruta, "utf8")).blocks.Evidencia ?? [];
      return String((bloque[bloque.length - 1] as Record<string, unknown>)["date"]);
    },
    esperado: "2026-11-01",
  },
  {
    criterio: "C5",
    nombre: "created de un ticket nuevo",
    valor: (p) => {
      const id = "BUGFIX-POS-NUEVO-20261101";
      createTicket({
        paths: p,
        id,
        title: "Ticket nuevo de prueba",
        type: "BUGFIX",
        module: "POS",
        request: "Solicitud de prueba con texto suficiente para crear el ticket.",
        now: () => AHORA,
      });
      const ruta = join(p.root, "tickets", "2026", id, "ticket.md");
      return String(parseTicket(readFileSync(ruta, "utf8")).fields.created);
    },
    esperado: "2026-11-01",
  },
  {
    criterio: "C6",
    nombre: "id del recibo de una compuerta",
    valor: async (p) => {
      writeFixtureTicket(p.root, { id: TICKET });
      await runGate(p, {
        gateId: "plan",
        ticketId: TICKET,
        jev: evaluador(0.95),
        now: () => AHORA,
      });
      const recibos = readdirSync(join(p.root, ".valmen", "receipts"));
      const texto = readFileSync(
        join(p.root, ".valmen", "receipts", recibos[0] as string),
        "utf8",
      );
      return (JSON.parse(texto.split("\n")[0] as string) as { id: string }).id.slice(0, 12);
    },
    esperado: "GR-20261101-",
  },
  {
    criterio: "C7",
    nombre: "id de una autorización de aprobación",
    valor: (p) =>
      crearAutorizacionDeAprobacion({
        root: p.root,
        actor: "Juan Andrade",
        quote: FRASE,
        types: ["BUGFIX"],
        modules: ["pos"],
        maxRisk: "normal",
        dailyQuota: 3,
        validDays: 30,
        source: "cli",
        ahora: AHORA,
        env: {},
      }).id.slice(0, 13),
    esperado: "APA-20261101-",
  },
  {
    criterio: "C8",
    nombre: "id de una autorización de QA",
    valor: (p) =>
      crearAutorizacion({
        root: p.root,
        actor: "Juan Andrade",
        quote: FRASE,
        types: ["BUGFIX"],
        modules: ["pos"],
        maxRisk: "normal",
        dailyQuota: 3,
        validDays: 30,
        source: "cli",
        ahora: AHORA,
        env: {},
      }).id.slice(0, 13),
    esperado: "QAA-20261101-",
  },
  {
    criterio: "C9",
    nombre: "cupo de aprobación: descuenta un uso del mismo día local",
    valor: (p) => {
      const a = crearAutorizacionDeAprobacion({
        root: p.root,
        actor: "Juan Andrade",
        quote: FRASE,
        types: ["BUGFIX"],
        modules: ["pos"],
        maxRisk: "normal",
        dailyQuota: 3,
        validDays: 30,
        source: "cli",
        ahora: USO_ANTERIOR,
        env: {},
      });
      registrarUsoDeCupoDeAprobacion({
        root: p.root,
        authorizationId: a.id,
        ticketId: TICKET,
        stage: "plan",
        ahora: USO_ANTERIOR,
      });
      return String(cupoRestanteDeAprobacion(p.root, a, AHORA));
    },
    esperado: "2",
  },
  {
    criterio: "C10",
    nombre: "cupo de QA: descuenta un uso del mismo día local",
    valor: (p) => {
      const a = crearAutorizacion({
        root: p.root,
        actor: "Juan Andrade",
        quote: FRASE,
        types: ["BUGFIX"],
        modules: ["pos"],
        maxRisk: "normal",
        dailyQuota: 3,
        validDays: 30,
        source: "cli",
        ahora: USO_ANTERIOR,
        env: {},
      });
      registrarUsoDeCupo({
        root: p.root,
        authorizationId: a.id,
        ticketId: TICKET,
        ahora: USO_ANTERIOR,
      });
      return String(cupoRestante(p.root, a, AHORA));
    },
    esperado: "2",
  },
  {
    criterio: "C11",
    nombre: "fecha de un aprendizaje guardado",
    valor: (p) => {
      saveLearning(p, {
        title: "Aprendizaje",
        body: "Cuerpo del aprendizaje.",
        now: () => AHORA,
      });
      return (listLearnings(p)[0] as { date: string }).date;
    },
    esperado: "2026-11-01",
  },
  {
    criterio: "C12",
    nombre: "fecha de una propuesta de estándar",
    valor: (p) => {
      proposeStandard(p, {
        title: "Una regla",
        rule: "Una regla de prueba.",
        why: "Porque sí.",
        area: "proceso",
        tickets: [],
        now: () => AHORA,
      });
      return (listProposals(p)[0] as { date: string }).date;
    },
    esperado: "2026-11-01",
  },
  {
    criterio: "C13",
    nombre: "id de una delegación abierta",
    valor: (p) => {
      writeFixtureTicket(p.root, { id: TICKET });
      return grantDelegation({
        paths: p,
        tickets: [TICKET],
        quote: FRASE,
        now: () => AHORA,
      }).id;
    },
    esperado: "DEL-20261101-001",
  },
  {
    criterio: "C14",
    nombre: "estado de una delegación cerrada a esa hora",
    valor: (p) => {
      writeFixtureTicket(p.root, { id: TICKET });
      const d = grantDelegation({
        paths: p,
        tickets: [TICKET],
        quote: FRASE,
        now: () => AHORA,
      });
      finishDelegation(p, d, AHORA);
      const linea = statusDelegated(p, d, false)
        .stdout.split("\n")
        .find((l) => l.startsWith("Estado:"));
      return /terminada el (\d{4}-\d{2}-\d{2})/.exec(linea ?? "")?.[1] ?? "";
    },
    esperado: "2026-11-01",
  },
];

describe("R-FEC-001: la fecha de día sale con el time-zone del proyecto", () => {
  it.each(SITIOS)("$criterio $nombre", async ({ valor, esperado }) => {
    const paths = proyecto("America/Bogota");
    expect(await valor(paths)).toBe(esperado);
  });

  it("C2 sin time-zone la fecha sale en UTC", () => {
    const paths = proyecto(null);
    expect(fechaLocal(paths.root, AHORA)).toBe("2026-11-02");
  });

  it("C17 sin time-zone el evento de una transición lleva el día UTC, no el de la máquina", () => {
    const paths = proyecto(null);
    // Con la máquina en Bogotá, su día local es el 1 y el de UTC es el 2: el caso distingue los dos.
    process.env["TZ"] = "America/Bogota";
    try {
      transicionar(paths);
    } finally {
      process.env["TZ"] = "Pacific/Auckland";
    }
    expect(evento(paths)["date"]).toBe("2026-11-02");
  });
});

describe("R-FEC-002: los instantes no cambian de formato", () => {
  it("C15 el at del evento de la transición sigue siendo el ISO UTC con Z", () => {
    const paths = proyecto("America/Bogota");
    transicionar(paths);
    expect(evento(paths)["at"]).toBe(AHORA_ISO);
  });

  it("C16 el at del cierre de la delegación sigue siendo el ISO UTC con Z", () => {
    const paths = proyecto("America/Bogota");
    writeFixtureTicket(paths.root, { id: TICKET });
    const d = grantDelegation({ paths, tickets: [TICKET], quote: FRASE, now: () => AHORA });
    expect(d.at).toBe(AHORA_ISO);
    expect(finishDelegation(paths, d, AHORA).at).toBe(AHORA_ISO);
  });
});

describe("R-FEC-001: ningún sitio calcula la fecha de día con el reloj UTC a mano", () => {
  /**
   * Los lectores que siguen con `toISOString().slice(0, 10)`, porque no escriben una fecha de día:
   * `budget.ts` recorta una ventana de instantes ya escritos (lista del Diagnóstico) y `server.ts`
   * valida que un texto de fecha sea una fecha real (viaja del texto al instante y vuelve, sin leer
   * el reloj).
   */
  const LECTORES = new Set([
    "packages/engine/src/budget.ts",
    "packages/server/src/server.ts",
  ]);

  function fuentes(dir: string): string[] {
    const salida: string[] = [];
    for (const nombre of readdirSync(dir)) {
      const ruta = join(dir, nombre);
      if (nombre === "node_modules" || nombre === "dist") continue;
      if (statSync(ruta).isDirectory()) salida.push(...fuentes(ruta));
      else if (ruta.endsWith(".ts")) salida.push(ruta);
    }
    return salida;
  }

  it("C18 packages/*/src no usa toISOString().slice(0, 10) fuera de los lectores declarados", () => {
    const raiz = join(import.meta.dirname, "..");
    const hallazgos: string[] = [];
    for (const paquete of readdirSync(join(raiz, "packages"))) {
      const src = join(raiz, "packages", paquete, "src");
      try {
        if (!statSync(src).isDirectory()) continue;
      } catch {
        continue;
      }
      for (const archivo of fuentes(src)) {
        const rel = relative(raiz, archivo).split("\\").join("/");
        if (LECTORES.has(rel)) continue;
        const texto = readFileSync(archivo, "utf8");
        if (/toISOString\(\)\s*\.slice\(\s*0\s*,\s*10\s*\)/.test(texto))
          hallazgos.push(rel);
      }
    }
    expect(hallazgos).toEqual([]);
  });
});
