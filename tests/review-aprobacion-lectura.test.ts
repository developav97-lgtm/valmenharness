/**
 * La lectura del registro que arma la entrada de la regla de aprobación de un REVIEW
 * (FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129).
 *
 * Registro temporal, recibos reales construidos con `buildReceipt`. La lectura no escribe nada: se
 * comprueba comparando los archivos antes y después.
 */
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  DEFAULT_POLICY,
  type GateReceipt,
  type Proposition,
  type PropositionAnswer,
  buildReceipt,
  decide,
  withHumanDecision,
} from "../packages/gate/src/index.js";
import {
  POLITICA_POR_DEFECTO_ID,
  type RegistryPaths,
  appendReceipt,
  buildGateState,
  leerDecisionDeAprobacionDeReview,
  revocarAutorizacionDeAprobacion,
  supuestosPendientes,
} from "../packages/engine/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const AHORA = new Date("2026-11-02T15:00:00.000Z");
const ID = "FEATURE-REVIEW-LECTURA-20261129";

let root: string;
const paths = (): RegistryPaths => ({ root, ticketsDir: "tickets" });
const rutaTicket = (): string => join(root, "tickets", "2026", ID, "ticket.md");

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "valmen-review-lectura-"));
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function ticket(opciones: { tipo?: string; riesgo?: string; supuestos?: string } = {}): void {
  writeFixtureTicket(root, {
    id: ID,
    workflowStatus: "planned",
    type: opciones.tipo ?? "FEATURE",
    riskLevel: opciones.riesgo ?? "normal",
    module: "GATE",
    aprobacionRegistrada: false,
  });
  if (opciones.supuestos !== undefined) {
    const texto = readFileSync(rutaTicket(), "utf8");
    writeFileSync(
      rutaTicket(),
      texto.replace(
        "## Descripción funcional",
        `### Supuestos y decisiones pendientes\n\n${opciones.supuestos}\n\n## Descripción funcional`,
      ),
      "utf8",
    );
  }
}

const PROPOSICIONES: Proposition[] = [
  { id: "cubre_todos_los_criterios", kind: "noul", instructions: "cubre", weight: 3 },
];

/** Un recibo de la compuerta `plan` con el valor dado: 0,78 cae en la banda de revisión. */
function recibo(intento: number, valor: number, humana?: "approve" | "reject"): GateReceipt {
  const texto = readFileSync(rutaTicket(), "utf8");
  const respuestas: PropositionAnswer[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", value: valor },
  ];
  let r = buildReceipt({
    id: `GR-20261102-${ID}-plan-${intento}`,
    gate: "plan",
    propositions: PROPOSICIONES,
    policy: DEFAULT_POLICY,
    subject: { type: "ticket", id: ID, revision: "1" },
    decision: decide(PROPOSICIONES, respuestas, DEFAULT_POLICY),
    state: buildGateState(texto),
    answers: respuestas,
    mechanicalChecks: [],
    model: null,
    usage: null,
    latencyMs: 1,
    decidedAt: `2026-11-02T14:0${intento}:00.000Z`,
  });
  if (humana !== undefined) {
    r = withHumanDecision(r, {
      actor: "Juan Andrade",
      decision: humana,
      reason: "prueba",
      channel: "cli",
      decidedAt: "2026-11-02T14:30:00.000Z",
    });
  }
  appendReceipt(paths(), ID, r);
  return r;
}

const leer = () => leerDecisionDeAprobacionDeReview(paths(), ID, "plan", AHORA);

/** Todos los archivos del registro con su contenido, para comparar antes y después. */
function instantanea(dir: string = root, acumulado: Record<string, string> = {}): Record<string, string> {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) instantanea(ruta, acumulado);
    else acumulado[ruta] = readFileSync(ruta, "utf8");
  }
  return acumulado;
}

describe("la lectura de la decisión de aprobación de un REVIEW", () => {
  it("control: un REVIEW de un FEATURE normal con la política vigente aprueba el agente", () => {
    ticket();
    recibo(1, 0.78);
    expect(leer().veredicto).toBe("aprueba-el-agente");
  });

  it("supuestos: uno sin resolver frena y cita su pregunta", () => {
    ticket({ supuestos: "- S-1: ¿qué columna se agrega a la tabla de órdenes?" });
    recibo(1, 0.78);
    const d = leer();
    expect(d.veredicto).toBe("frena");
    expect(d.citas.join(" ")).toContain("¿qué columna se agrega a la tabla de órdenes?");
  });

  it("supuestos: uno que cita su decisión no frena", () => {
    ticket({ supuestos: "- S-1: ¿qué columna se agrega? Decidido: `estado`, por D-001." });
    recibo(1, 0.78);
    expect(leer().veredicto).toBe("aprueba-el-agente");
  });

  describe("supuestosPendientes", () => {
    const pendientes = (cuerpo: string) =>
      supuestosPendientes(`### Supuestos y decisiones pendientes\n\n${cuerpo}\n\n## Descripción funcional\n`);

    it("supuestos: una sección vacía, un comentario, «Ninguno» o «Sin decisiones pendientes» no cuentan", () => {
      expect(pendientes("")).toEqual([]);
      expect(pendientes("<!-- si hay alguno, listalo -->\nNinguno.")).toEqual([]);
      expect(pendientes("Sin decisiones pendientes.")).toEqual([]);
      expect(pendientes("<!-- solo un comentario -->")).toEqual([]);
    });

    it("supuestos: cada forma de resolver cuenta como resuelto", () => {
      for (const marca of ["Decidido", "Respuesta del PO", "decidido por el PO", "Resuelto"]) {
        expect(pendientes(`- S-1: ¿algo? ${marca}: sí.`)).toEqual([]);
      }
    });

    it("supuestos: una negación o un «pendiente de…» sigue pendiente aunque nombre la marca", () => {
      for (const texto of [
        "¿Qué campo? Pendiente de respuesta del PO.",
        "¿Qué campo? Aún no decidido por el PO.",
        "¿Qué campo? Sin respuesta del PO todavía.",
        "¿Qué campo? No resuelto.",
        "¿Qué campo? Pendiente de respuesta del PO: falta.",
      ]) {
        expect(pendientes(`- S-1: ${texto}`).map((s) => s.id)).toEqual(["S-1"]);
      }
    });

    it("supuestos: la marca de resolución como tal cuenta, también la del propio ticket", () => {
      for (const texto of [
        "¿Algo? **Resuelto — Respuesta del PO** (2026-11-29, AskUserQuestion): «Versión nueva».",
        "¿Algo? Resuelto: sí.",
        "¿Algo? Decidido: `estado`.",
        "¿Algo? Respuesta del PO (2026-11-29): sí.",
        "¿Algo? **Resuelto**",
      ]) {
        expect(pendientes(`- S-1: ${texto}`)).toEqual([]);
      }
    });

    it("supuestos: un elemento sin marca es pendiente y conserva su pregunta", () => {
      const p = pendientes("- S-1: ¿uno?\n- S-2: ¿dos? Decidido: sí.\n- S-3: ¿tres?");
      expect(p.map((s) => s.pregunta)).toEqual(["¿uno?", "¿tres?"]);
    });

    it("supuestos: un ticket sin la sección no tiene pendientes", () => {
      expect(supuestosPendientes("## Solicitud original\n\nx\n")).toEqual([]);
    });
  });

  it("politica revocada: la regla pasa a de una persona sin reiniciar", () => {
    ticket();
    recibo(1, 0.78);
    expect(leer().veredicto).toBe("aprueba-el-agente");
    revocarAutorizacionDeAprobacion({
      root,
      id: POLITICA_POR_DEFECTO_ID,
      actor: "Juan Andrade",
      reason: "prueba",
      source: "cli",
      ahora: new Date("2026-11-02T14:50:00.000Z"),
      env: {},
    });
    const d = leer();
    expect(d.veredicto).toBe("de-una-persona");
    expect(d.citas).toContain("politica:revocada");
  });

  it("un ticket SECURITY es de una persona aunque la política exista", () => {
    ticket({ tipo: "SECURITY" });
    recibo(1, 0.78);
    expect(leer().veredicto).toBe("de-una-persona");
  });

  it("un riesgo alto es de una persona", () => {
    ticket({ riesgo: "high" });
    recibo(1, 0.78);
    expect(leer().veredicto).toBe("de-una-persona");
  });

  it("review repetido: dos recibos review del mismo estado frenan", () => {
    ticket();
    recibo(1, 0.78);
    recibo(2, 0.78);
    expect(leer().veredicto).toBe("frena");
  });

  it("un rechazo humano del último recibo es de una persona", () => {
    ticket();
    recibo(1, 0.78, "reject");
    expect(leer().veredicto).toBe("de-una-persona");
  });

  it("sin review: un recibo aprobado o bloqueado no devuelve «aprueba el agente»", () => {
    ticket();
    recibo(1, 0.99);
    expect(leer().veredicto).not.toBe("aprueba-el-agente");
    rmSync(join(root, ".valmen", "receipts"), { recursive: true, force: true });
    recibo(1, 0.02);
    expect(leer().veredicto).not.toBe("aprueba-el-agente");
  });

  it("sin review: una compuerta sin recibo frena", () => {
    ticket();
    expect(leer().veredicto).toBe("frena");
  });

  it("solo lectura: deja idénticos los archivos del ticket y los recibos", () => {
    ticket({ supuestos: "- S-1: ¿uno?" });
    recibo(1, 0.78);
    recibo(2, 0.78);
    const antes = instantanea();
    leer();
    leerDecisionDeAprobacionDeReview(paths(), ID, "analysis", AHORA);
    expect(instantanea()).toEqual(antes);
  });
});
