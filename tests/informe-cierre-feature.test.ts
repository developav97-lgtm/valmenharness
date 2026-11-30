/**
 * El informe de cierre de feature (FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129).
 *
 * Un caso por regla del ticket (C1 a C13 y C16 a C18). El informe se arma con el registro real
 * en un laboratorio: una feature con su `tickets.yaml`, tickets con la sección
 * `### Aprobaciones del agente` (escrita por `anexarEntradaDeAprobacion`) y ciclos de `## QA`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { REAL_GIT, runDelegation, type DelegationDeps } from "../packages/cli/src/delegation.js";
import { run } from "../packages/cli/src/main.js";
import {
  anexarEntradaDeAprobacion,
  appendReceipt,
  grantDelegation,
  type EntradaDeAprobacionDelAgente,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import * as informe from "../packages/engine/src/feature-report.js";
import { materializeFeature } from "../packages/engine/src/materialize.js";
import { renderFixtureTicket } from "./helpers/fixtures.js";
import { vi } from "vitest";

let lab: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });
const FEATURE = join(".valmen", "features", "kardex");
const A = "FEATURE-INVENTARIO-MODELO-20260924";
const B = "FEATURE-INVENTARIO-API-20260924";
const PALABRAS = "Corre la feature completa y decide tú según tu recomendación";
const SECRETO = "AKIAABCDEFGHIJKLMNOP"; // valmen:allow-secret llave falsa de la prueba

const GRAFO = [
  "feature: kardex",
  "sprints:",
  "  - id: S1",
  "    goal: Modelo y API",
  "    tickets:",
  `      - id: ${B}`,
  "        title: API de consulta",
  "        depends_on:",
  `          - ${A}`,
  `      - id: ${A}`,
  "        title: Modelo de datos",
  "        depends_on: []",
  "coverage:",
  "  - requirement: R-INV-001",
  "    covered_by:",
  `      - ${A}`,
  `      - ${B}`,
  "gaps: []",
  "",
].join("\n");

const rutaDe = (id: string): string => join(lab, "tickets", "2026", id, "ticket.md");

function entrada(parcial: Partial<EntradaDeAprobacionDelAgente> = {}): EntradaDeAprobacionDelAgente {
  return {
    fecha: "2026-11-29",
    etapa: "plan",
    recibo: "REC-plan-001",
    veredicto: "review",
    proposiciones: [{ id: "cubre_todos_los_criterios", valor: 0.62 }],
    quien: "revisor openai/gpt-5.6",
    motivo: "el riesgo es de texto y está acotado",
    autorizacion: "APR-001",
    ...parcial,
  };
}

/** Anexa una entrada a la sección de aprobaciones del ticket. */
function aprobar(id: string, e: EntradaDeAprobacionDelAgente): void {
  const texto = readFileSync(rutaDe(id), "utf8");
  writeFileSync(rutaDe(id), anexarEntradaDeAprobacion(texto, e), "utf8");
}

interface Ciclo {
  readonly resultado?: string;
  readonly confirmacion: string;
}

/** Reemplaza el bloque `## QA` por un ciclo (pendiente y cierre) por cada elemento. */
function ponerQa(id: string, ciclos: readonly Ciclo[]): void {
  const entradas: Record<string, unknown>[] = [];
  ciclos.forEach((c, i) => {
    const n = i * 2;
    entradas.push({
      id: `QA-${String(n + 1).padStart(3, "0")}`,
      date: "2026-11-29",
      build_reference: "abc1234",
      environment: "dev",
      result: "pending",
      findings: [],
      correction: null,
      po_confirmation: null,
    });
    entradas.push({
      id: `QA-${String(n + 2).padStart(3, "0")}`,
      date: "2026-11-29",
      build_reference: "abc1234",
      environment: "dev",
      result: c.resultado ?? "approved",
      findings: [],
      correction: null,
      po_confirmation: c.confirmacion,
    });
  });
  const texto = readFileSync(rutaDe(id), "utf8");
  writeFileSync(
    rutaDe(id),
    texto.replace(
      /## QA\n\n```json\n\[\]\n```/,
      `## QA\n\n\`\`\`json\n${JSON.stringify(entradas, null, 2)}\n\`\`\``,
    ),
    "utf8",
  );
}

const DELEGACION =
  "«Corre la feature completa y decide tú» — delegación DEL-20261129-004 del PO Juan David Andrade";

/** Un recibo de REVIEW que una persona resolvió con `gate-decide`. */
function reciboDePersona(id: string, decision: "approve" | "reject" = "approve"): void {
  appendReceipt(PATHS(), id, {
    kind: "gate-receipt",
    receiptVersion: 1,
    schemaVersion: "1",
    id: `GR-persona-${id}`,
    gate: "plan",
    gateHash: "h",
    subject: { type: "ticket", id },
    outcome: "review",
    reason: "en banda",
    actor: "engine",
    decidedAt: "2026-11-29T10:00:00Z",
    stateHash: "s",
    policy: {},
    mechanicalChecks: [],
    modelAnswers: [],
    propositions: [
      { id: "cubre_todos_los_criterios", value: 0.55, inBand: true },
      { id: "riesgos_cubren_impactos", value: 0.95, inBand: false },
    ],
    model: null,
    usage: null,
    latencyMs: null,
    escalatedTo: "human",
    humanDecision: {
      actor: "Juan David Andrade",
      decision,
      reason: "el alcance es de texto, lo revisé",
      channel: "cli",
      decidedAt: "2026-11-29T11:00:00Z",
    },
  } as never);
}

const POLITICA = `policy:QAA-20261129-001:sha256:${"a".repeat(64)}|recibo:.valmen/receipts/x.json:1`;

function ponerEstado(id: string, estado: string): void {
  writeFileSync(
    rutaDe(id),
    readFileSync(rutaDe(id), "utf8").replace(
      /^workflow_status: .*$/m,
      `workflow_status: ${estado}`,
    ),
    "utf8",
  );
}

const CRITERIOS = [
  "- [x] El modelo guarda cada movimiento.",
  "      <!-- test: npx vitest run tests/modelo.test.ts -->",
  "- [ ] La consulta lista los movimientos.",
  "      <!-- test: npx vitest run tests/consulta.test.ts -->",
  "- [x] La pantalla se ve bien en móvil.",
  "      <!-- verify: manual -->",
  "- [ ] El kardex imprime sin cortes.",
  "      <!-- verify: manual -->",
].join("\n");

function armar(): string {
  return informe.renderInformeDeFeature(informe.armarInformeDeFeature(PATHS(), "kardex"));
}

function seccion(texto: string, titulo: string): string {
  const i = texto.indexOf(`## ${titulo}`);
  if (i < 0) return "";
  const fin = texto.indexOf("\n## ", i + 1);
  return texto.slice(i, fin < 0 ? undefined : fin);
}

function deps(): DelegationDeps {
  return {
    runGate: async () => {
      throw new Error("delegation finish no debe correr compuertas");
    },
    decide: () => {
      throw new Error("delegation finish no debe registrar decisiones humanas");
    },
    ...REAL_GIT,
  };
}

async function correr(
  argv: readonly string[],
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
    const codigo = await run(argv);
    return { codigo, stdout, stderr };
  } finally {
    out.mockRestore();
    err.mockRestore();
  }
}

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-informe-"));
  mkdirSync(join(lab, FEATURE, "spec", "inventario"), { recursive: true });
  writeFileSync(
    join(lab, FEATURE, "feature.md"),
    [
      "---",
      "schema_version: 2",
      "id: kardex",
      "title: Kardex de inventario",
      "state: decomposed",
      "created: 2026-09-24",
      "updated: 2026-09-24",
      "---",
      "",
      "# Kardex de inventario",
      "",
    ].join("\n"),
    "utf8",
  );
  writeFileSync(
    join(lab, FEATURE, "spec", "inventario", "spec.md"),
    "### Requirement: R-INV-001 — El sistema DEBE registrar cada movimiento\n\nEl kardex lista entradas y salidas.\n",
    "utf8",
  );
  writeFileSync(join(lab, FEATURE, "tickets.yaml"), GRAFO, "utf8");
  materializeFeature(PATHS(), "kardex");
  // Los tickets materializados se reemplazan por fixtures con criterios declarados.
  for (const id of [A, B]) {
    writeFileSync(
      rutaDe(id),
      renderFixtureTicket({ id, workflowStatus: "in_progress", criterios: CRITERIOS }),
      "utf8",
    );
  }
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

describe("valmen feature report", () => {
  it("C1: imprime el informe de la feature con código de salida 0", async () => {
    const r = await correr(["feature", "report", "kardex", "--root", lab]);
    expect(r.codigo).toBe(0);
    expect(r.stdout).toContain("kardex");
    expect(r.stdout).toContain("## Tickets");
  });

  it("C1: el alias informe imprime lo mismo", async () => {
    const a = await correr(["feature", "report", "kardex", "--root", lab]);
    const b = await correr(["feature", "informe", "kardex", "--root", lab]);
    expect(b.codigo).toBe(0);
    expect(b.stdout).toBe(a.stdout);
  });

  it("C11: un slug sin feature falla con mensaje y código distinto de 0", async () => {
    const r = await correr(["feature", "report", "no-existe", "--root", lab]);
    expect(r.codigo).not.toBe(0);
    expect(r.stderr).toContain("no-existe");
    expect(r.stdout).toBe("");
  });

  it("C11: sin slug falla con código distinto de 0", async () => {
    const r = await correr(["feature", "report", "--root", lab]);
    expect(r.codigo).not.toBe(0);
  });
});

describe("el informe: tickets", () => {
  it("C2: lista los tickets en el orden del grafo, cada uno con su estado", () => {
    ponerEstado(A, "closed");
    const tickets = seccion(armar(), "Tickets");
    expect(tickets.indexOf(A)).toBeGreaterThan(-1);
    expect(tickets.indexOf(A)).toBeLessThan(tickets.indexOf(B));
    expect(tickets).toMatch(new RegExp(`${A}.*closed`));
    expect(tickets).toMatch(new RegExp(`${B}.*in_progress`));
  });
});

describe("el informe: REVIEW aprobados por el agente", () => {
  it("C3: lista la entrada con su ticket, recibo, etapa y aprobador", () => {
    aprobar(A, entrada());
    const review = seccion(armar(), "REVIEW aprobados por el agente");
    expect(review).toContain(A);
    expect(review).toContain("REC-plan-001");
    expect(review).toContain("plan");
    expect(review).toContain("revisor openai/gpt-5.6");
  });

  it("C4: muestra el motivo de la aprobación", () => {
    aprobar(A, entrada());
    expect(seccion(armar(), "REVIEW aprobados por el agente")).toContain(
      "el riesgo es de texto y está acotado",
    );
  });

  it("C16: muestra las proposiciones en duda con su puntaje", () => {
    aprobar(
      A,
      entrada({
        proposiciones: [
          { id: "cubre_todos_los_criterios", valor: 0.62 },
          { id: "riesgos_cubren_impactos", valor: 0.7 },
        ],
      }),
    );
    const review = seccion(armar(), "REVIEW aprobados por el agente");
    expect(review).toContain("cubre_todos_los_criterios (0,62)");
    expect(review).toContain("riesgos_cubren_impactos (0,7)");
  });

  it("C5: una aprobación con veredicto approve no aparece", () => {
    aprobar(A, entrada({ veredicto: "approve", recibo: "REC-aprobada-limpia", motivo: "sin dudas" }));
    const review = seccion(armar(), "REVIEW aprobados por el agente");
    expect(review).not.toContain("REC-aprobada-limpia");
    expect(review).not.toContain("sin dudas");
  });

  it("C9: un ticket sin la sección se informa «sin dato»", () => {
    aprobar(A, entrada());
    const review = seccion(armar(), "REVIEW aprobados por el agente");
    expect(review).toMatch(new RegExp(`${B}.*sin dato`));
    expect(review).not.toMatch(new RegExp(`${A}.*sin dato`));
  });

  it("C9: sin entradas en toda la feature la sección dice «sin dato» por ticket", () => {
    const review = seccion(armar(), "REVIEW aprobados por el agente");
    expect(review).toMatch(new RegExp(`${A}.*sin dato`));
    expect(review).toMatch(new RegExp(`${B}.*sin dato`));
  });

  it("C17: una entrada ilegible se cuenta sin tumbar el informe", () => {
    aprobar(A, entrada());
    const texto = readFileSync(rutaDe(A), "utf8");
    writeFileSync(
      rutaDe(A),
      anexarEntradaDeAprobacion(texto, entrada({ recibo: "REC-buena-002" })) +
        "",
      "utf8",
    );
    // Una entrada rota: cabecera sin el resto de sus líneas.
    const roto = readFileSync(rutaDe(A), "utf8").replace(
      /(### Aprobaciones del agente[\s\S]*?)(\n```|\n## |$)/,
      (_m, cuerpo: string, cola: string) => `${cuerpo}\n- esto no es una entrada legible${cola}`,
    );
    writeFileSync(rutaDe(A), roto, "utf8");
    const review = seccion(armar(), "REVIEW aprobados por el agente");
    expect(review).toContain("REC-plan-001");
    expect(review).toContain("REC-buena-002");
    expect(review).toMatch(/1 ilegible/);
  });

  it("C3: un REVIEW que resolvió una persona con gate-decide aparece como aprobó una persona", () => {
    reciboDePersona(B);
    const review = seccion(armar(), "REVIEW aprobados por el agente");
    expect(review).toContain(B);
    expect(review).toContain("GR-persona-" + B);
    expect(review).toContain("aprobó una persona");
    expect(review).toContain("Juan David Andrade");
    expect(review).toContain("el alcance es de texto, lo revisé");
    expect(review).toContain("cubre_todos_los_criterios (0,55)");
    expect(review).not.toContain("riesgos_cubren_impactos");
    expect(review).not.toMatch(new RegExp(`${B}.*sin dato`));
  });

  it("C3: las entradas del agente se rotulan como aprobó el agente", () => {
    aprobar(A, entrada());
    expect(seccion(armar(), "REVIEW aprobados por el agente")).toContain("aprobó el agente");
  });

  it("C5: un REVIEW que la persona rechazó no aparece como aprobado", () => {
    reciboDePersona(B, "reject");
    expect(seccion(armar(), "REVIEW aprobados por el agente")).not.toContain("GR-persona-" + B);
  });

  it("C10: un secreto en el motivo no aparece en el informe", () => {
    aprobar(A, entrada({ motivo: `usé la llave ${SECRETO} para probar` }));
    const texto = armar();
    expect(texto).not.toContain(SECRETO);
    expect(texto).toContain("omitido");
  });
});

describe("el informe: QA por comando y validación del PO", () => {
  it("C6: la QA por comando lista los ciclos de política con sus criterios test", () => {
    ponerQa(A, [{ confirmacion: POLITICA }]);
    const qa = seccion(armar(), "QA cerrada por comando");
    expect(qa).toContain(A);
    expect(qa).toContain("QAA-20261129-001");
    expect(qa).toContain("El modelo guarda cada movimiento.");
    expect(qa).toContain("La consulta lista los movimientos.");
    expect(qa).not.toContain("La pantalla se ve bien en móvil.");
  });

  it("C7: la validación del PO lista los ciclos de una persona, sin los de política", () => {
    ponerQa(A, [{ confirmacion: POLITICA }]);
    ponerQa(B, [{ confirmacion: "Juan: lo probé en pantalla y funciona" }]);
    const texto = armar();
    const po = seccion(texto, "Validación del PO en pantalla");
    expect(po).toContain("lo probé en pantalla y funciona");
    expect(po).not.toContain("QAA-20261129-001");
    expect(seccion(texto, "QA cerrada por comando")).not.toContain("lo probé en pantalla");
  });

  it("C7: un ciclo que no quedó aprobado no se lista", () => {
    ponerQa(B, [{ resultado: "changes_requested", confirmacion: "Juan: falló el botón" }]);
    expect(seccion(armar(), "Validación del PO en pantalla")).not.toContain("falló el botón");
  });

  it("C8: lista cada criterio verify: manual con su estado de marca", () => {
    const po = seccion(armar(), "Validación del PO en pantalla");
    expect(po).toMatch(/La pantalla se ve bien en móvil\./);
    expect(po).toMatch(/marcado.*La pantalla se ve bien en móvil\./);
    expect(po).toMatch(/pendiente.*El kardex imprime sin cortes\./);
    expect(po).not.toContain("El modelo guarda cada movimiento.");
  });

  it("C6: un ticket con todos sus criterios test cerrado por una delegación va a QA por comando", () => {
    writeFileSync(
      rutaDe(A),
      renderFixtureTicket({
        id: A,
        workflowStatus: "closed",
        criterios: [
          "- [x] El modelo guarda cada movimiento.",
          "      <!-- test: npx vitest run tests/modelo.test.ts -->",
        ].join("\n"),
      }),
      "utf8",
    );
    ponerQa(A, [{ confirmacion: DELEGACION }]);
    const texto = armar();
    const qa = seccion(texto, "QA cerrada por comando");
    expect(qa).toContain(A);
    expect(qa).toContain("DEL-20261129-004");
    expect(qa).toContain("El modelo guarda cada movimiento.");
    expect(seccion(texto, "Validación del PO en pantalla")).not.toContain("DEL-20261129-004");
  });

  it("C7: un ticket con criterios verify: manual cerrado con palabras de la persona sigue en pantalla", () => {
    ponerQa(B, [{ confirmacion: "Juan: lo probé en pantalla y funciona" }]);
    expect(seccion(armar(), "QA cerrada por comando")).not.toContain(B);
  });

  // Caso real de aprobacion-autonoma-informada (2026-11-30): cinco tickets de motor y CLI, todos
  // con criterios `test:`, cerrados con la frase del PO; el informe los mandaba a «en pantalla».
  it("un ticket con todos sus criterios test confirmado por una persona va a QA por comando", () => {
    writeFileSync(
      rutaDe(A),
      renderFixtureTicket({
        id: A,
        workflowStatus: "closed",
        criterios: [
          "- [x] El modelo guarda cada movimiento.",
          "      <!-- test: npx vitest run tests/modelo.test.ts -->",
        ].join("\n"),
      }),
      "utf8",
    );
    ponerQa(A, [{ confirmacion: "Puedes probar ratificar y cerrar tu" }]);
    const texto = armar();
    const qa = seccion(texto, "QA cerrada por comando");
    expect(qa).toContain(A);
    expect(qa).toContain("confirmó: Puedes probar ratificar y cerrar tu");
    expect(qa).toContain("El modelo guarda cada movimiento.");
    expect(seccion(texto, "Validación del PO en pantalla")).not.toContain(A);
  });

  it("un ticket con dos ciclos aprobados aparece una sola vez, con el último", () => {
    ponerQa(A, [{ confirmacion: "primera confirmación" }, { confirmacion: "segunda confirmación" }]);
    const texto = armar();
    expect(texto.split(`- ${A} · ciclo`).length - 1).toBe(1);
    expect(texto).toContain("segunda confirmación");
    expect(texto).not.toContain("primera confirmación");
  });

  it("C6/C7: sin ciclos dice «ninguno» en vez de inventar", () => {
    const texto = armar();
    expect(seccion(texto, "QA cerrada por comando")).toContain("ninguno");
  });
});

describe("el informe de cierre en disco", () => {
  it("C12: escribirInformeDeCierre regenera el archivo junto a tickets.yaml", () => {
    const ruta = informe.escribirInformeDeCierre(PATHS(), "kardex");
    expect(ruta).toBe(join(lab, FEATURE, "informe-cierre.md"));
    aprobar(A, entrada({ recibo: "REC-primera" }));
    informe.escribirInformeDeCierre(PATHS(), "kardex");
    const texto = readFileSync(ruta, "utf8");
    expect(texto).toContain("REC-primera");
    // Regenera, no anexa: una segunda corrida sin cambios deja el mismo archivo.
    informe.escribirInformeDeCierre(PATHS(), "kardex");
    expect(readFileSync(ruta, "utf8")).toBe(texto);
  });
});

describe("delegation finish", () => {
  const delegar = (feature: string | null, tickets?: string[]) =>
    grantDelegation({
      paths: PATHS(),
      ...(feature === null ? { tickets: tickets ?? [A] } : { feature }),
      quote: PALABRAS,
      actor: "Juan",
    }).id;

  it("C12: con feature escribe el informe y cita su ruta", async () => {
    delegar("kardex");
    const r = await runDelegation(PATHS(), ["finish"], {}, deps());
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(".valmen/features/kardex/informe-cierre.md");
    expect(existsSync(join(lab, FEATURE, "informe-cierre.md"))).toBe(true);
  });

  it("C13: con lista de tickets termina igual que hoy y no escribe el informe", async () => {
    delegar(null, [A]);
    const r = await runDelegation(PATHS(), ["finish"], {}, deps());
    expect(r.exitCode).toBe(0);
    expect(r.stdout).not.toContain("informe-cierre");
    expect(existsSync(join(lab, FEATURE, "informe-cierre.md"))).toBe(false);
  });

  it("C18: con el informe fallando termina como hoy y dice el fallo", async () => {
    delegar("kardex");
    // Una carpeta donde va el archivo hace fallar la escritura del informe, no el cierre.
    mkdirSync(join(lab, FEATURE, "informe-cierre.md"));
    const r = await runDelegation(PATHS(), ["finish"], {}, deps());
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("terminada");
    expect(r.stdout).toMatch(/informe de cierre.*no se pudo/i);
  });
});
