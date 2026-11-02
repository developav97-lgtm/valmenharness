/**
 * `valmen plan-amend`: enmendar el plan de un ticket en `in_progress` con compuerta y aprobación.
 *
 * Pedido de FEATURE-CLI-PLAN-AMEND-IN-PROGRESS-20261101. Hasta ahora, un hallazgo durante la
 * implementación que obligaba a cambiar el plan se resolvía editando `## Plan` a mano: el hash del
 * plan cambiaba, la aprobación dejaba de valer y nada lo decía hasta que alguien lo notaba. Lo que
 * se afirma acá es lo observable:
 *
 * 1. (R-ENM-001) El comando anexa un bloque `### Enmienda E-00N` al final de `## Plan` sin tocar
 *    lo anterior, deja un evento `plan-amended` con el motivo, y rechaza sin escribir lo que no
 *    puede enmendarse.
 * 2. (R-ENM-002) La compuerta `plan` se evalúa en `in_progress` solo con una enmienda pendiente;
 *    la entrega exige la aprobación vigente del plan enmendado.
 * 3. (R-ENM-003) La aprobación de la política por defecto de una enmienda se lista en
 *    `valmen ratify` como aprobación de esa enmienda.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseTicket } from "../packages/core/src/index.js";
import {
  DEFAULT_POLICY,
  type GateReceipt,
  type Proposition,
  type PropositionAnswer,
  buildReceipt,
  decide,
} from "../packages/gate/src/index.js";
import {
  PLAN_AMENDED_ACTION,
  type RegistryPaths,
  appendReceipt,
  aprobarPorAutorizacion,
  buildGateState,
  decisionesPorRatificar,
  enmendarPlan,
  enmiendaPendiente,
  hashDelPlan,
  runGate,
  transition,
} from "../packages/engine/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const ID = "FEATURE-CLI-PLAN-AMEND-LAB-20261101";
const AHORA = new Date("2026-11-01T08:00:00.000Z");
const MOTIVO = "El paso 2 omitía el módulo de reportes";
const TEXTO =
  "- Paso añadido: cambiar también `src/reportes.ts`.\n- Prueba añadida: `tests/reportes.test.ts`.";
const PASA = 'node -e "process.exit(0)"';

let lab: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });
const rutaDelTicket = (): string => join(lab, "tickets", "2026", ID, "ticket.md");
const textoDelTicket = (): string => readFileSync(rutaDelTicket(), "utf8");
const documento = () => parseTicket(textoDelTicket());
const eventos = (accion: string) =>
  (documento().blocks.Eventos ?? []).filter((e) => e["action"] === accion);

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-plan-amend-"));
  mkdirSync(join(lab, ".valmen"), { recursive: true });
  writeFileSync(
    join(lab, ".valmen", "config.yaml"),
    "name: Laboratorio\ntest-commands:\n  - node\n",
  );
});
afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

/** Un ticket con la aprobación del plan registrada, en el estado pedido. */
function armar(workflowStatus = "in_progress"): void {
  writeFixtureTicket(lab, {
    id: ID,
    workflowStatus,
    type: "FEATURE",
    module: "CLI",
    criterios: `- [ ] La suma funciona.\n      <!-- test: ${PASA} -->`,
    pruebas: `- Comando: \`${PASA}\`, directorio: la raíz del laboratorio.\n- Resultado esperado: sale con 0.`,
  });
}

const enmendar = (texto = TEXTO, motivo = MOTIVO) =>
  enmendarPlan({ paths: PATHS(), ticketId: ID, motivo, texto, now: () => AHORA });

const PROPOSICIONES: Proposition[] = [
  { id: "cubre_todos_los_criterios", kind: "noul", instructions: "cubre", weight: 3 },
];

/** Un recibo de la compuerta sobre el texto de ahora: approve (0.99), review (0.5) o block (0.01). */
function recibo(gate: string, valor: number): GateReceipt {
  const respuestas: PropositionAnswer[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", value: valor },
  ];
  const r = buildReceipt({
    id: `GR-20261101-${ID}-${gate}-${Math.round(valor * 100)}`,
    gate,
    propositions: PROPOSICIONES,
    policy: DEFAULT_POLICY,
    subject: { type: "ticket", id: ID, revision: "1" },
    decision: decide(PROPOSICIONES, respuestas, DEFAULT_POLICY),
    state: buildGateState(textoDelTicket()),
    answers: respuestas,
    mechanicalChecks: [],
    model: null,
    usage: null,
    latencyMs: 1,
    decidedAt: "2026-11-01T07:00:00.000Z",
  });
  appendReceipt(PATHS(), ID, r);
  return r;
}

/** Un evaluador que contesta todo a favor: la compuerta se corre en seco, sin red. */
const evaluadorQueAprueba = (async (options: {
  propositions?: readonly { id: string; kind: string }[];
}) => ({
  answers: (options?.propositions ?? []).map((p) =>
    p.kind === "choice"
      ? { id: p.id, kind: "choice" as const, choice: "completo", confidence: 0.95 }
      : { id: p.id, kind: "noul" as const, value: 0.96 },
  ),
  model: { provider: "openrouter", model: "m", resolvedVersion: "r" },
  usage: { inputTokens: 1, outputTokens: 1, costUsd: 0 },
  latencyMs: 1,
})) as unknown as typeof import("../packages/gate-jev/src/index.js").evaluateWithJev;

const gatePlan = () =>
  runGate(PATHS(), {
    gateId: "plan",
    ticketId: ID,
    jev: evaluadorQueAprueba,
    dryRun: true,
  });

const entregar = () =>
  transition({
    paths: PATHS(),
    ticketId: ID,
    entity: "ticket",
    to: "awaiting_user_tests",
    now: () => AHORA,
  });

/** Enmienda, compuerta en approve y aprobación de la política: deja el plan enmendado aprobado. */
function enmendarYAprobarPorPolitica(): GateReceipt {
  enmendar();
  const r = recibo("plan", 0.99);
  const res = aprobarPorAutorizacion({
    paths: PATHS(),
    ticketId: ID,
    etapa: "plan",
    ahora: AHORA,
    env: {},
  });
  expect(res.registrada).toBe(true);
  return r;
}

describe("R-ENM-001: el comando enmienda el plan sin tocar lo anterior", () => {
  it("C1: anexa al final de `## Plan` el bloque `### Enmienda E-001` con el texto dado", async () => {
    armar();
    const { planAmendCommand } = await import("../packages/cli/src/commands.js");

    const r = planAmendCommand(PATHS(), { id: ID, reason: MOTIVO, text: TEXTO });

    expect(r.exitCode).toBe(0);
    const plan = documento().sections.Plan ?? "";
    expect(plan).toContain("### Enmienda E-001");
    expect(plan).toContain(`- Motivo: ${MOTIVO}`);
    expect(plan.trimEnd().endsWith(TEXTO)).toBe(true);
    // Imprime lo que sigue: el ticket no se mueve y la compuerta y la aprobación son los pasos.
    expect(r.stdout).toContain("in_progress");
    expect(r.stdout).toContain(`valmen gate plan --id ${ID} --evaluator cascade`);
    expect(r.stdout).toContain(`valmen approve-by-authorization --id ${ID} --stage plan`);
    expect(documento().fields.workflow_status).toBe("in_progress");
  });

  it("C1: --file lee el texto de un archivo y exige exactamente uno de --text o --file", async () => {
    armar();
    const { planAmendCommand } = await import("../packages/cli/src/commands.js");
    const archivo = join(lab, "enmienda.md");
    writeFileSync(archivo, TEXTO, "utf8");

    const sinFuente = planAmendCommand(PATHS(), { id: ID, reason: MOTIVO });
    const conAmbas = planAmendCommand(PATHS(), {
      id: ID,
      reason: MOTIVO,
      text: TEXTO,
      file: archivo,
    });
    expect(sinFuente.exitCode).not.toBe(0);
    expect(conAmbas.exitCode).not.toBe(0);
    expect(textoDelTicket()).not.toContain("### Enmienda");

    const r = planAmendCommand(PATHS(), { id: ID, reason: MOTIVO, file: archivo });
    expect(r.exitCode).toBe(0);
    expect(documento().sections.Plan).toContain("Paso añadido");
  });

  it("C2: el texto del plan anterior a la enmienda queda igual", () => {
    armar();
    const antes = (documento().sections.Plan ?? "").trimEnd();

    enmendar();

    const despues = documento().sections.Plan ?? "";
    expect(despues.startsWith(antes)).toBe(true);
  });

  it("C3: el evento `plan-amended` guarda el motivo y los hashes del plan antes y después", () => {
    armar();
    const hashAntes = hashDelPlan(documento());

    enmendar();

    const [evento] = eventos(PLAN_AMENDED_ACTION);
    const d = JSON.parse(String(evento?.["details"])) as Record<string, string>;
    expect(d["id"]).toBe("E-001");
    expect(d["motivo"]).toBe(MOTIVO);
    expect(d["planHashAnterior"]).toBe(hashAntes);
    expect(d["planHash"]).toBe(hashDelPlan(documento()));
    expect(d["planHash"]).not.toBe(hashAntes);
    expect(d["fecha"]).toBe("2026-11-01");
  });

  it("C4: una segunda enmienda se numera E-002 y deja la primera intacta", () => {
    armar();
    enmendar();
    const primera = documento().sections.Plan ?? "";

    enmendar("- Otro paso añadido.", "Faltaba un caso");

    const plan = documento().sections.Plan ?? "";
    expect(plan.startsWith(primera.trimEnd())).toBe(true);
    expect(plan).toContain("### Enmienda E-002");
    expect(eventos(PLAN_AMENDED_ACTION)).toHaveLength(2);
  });

  it("anexa antes del comentario HTML que cierra `## Plan`", () => {
    armar();
    const comentario = "<!-- Los criterios de la sección siguiente se numeran C1…Cn. -->";
    writeFileSync(
      rutaDelTicket(),
      textoDelTicket().replace(
        "\n## Criterios de aceptación",
        `\n${comentario}\n\n## Criterios de aceptación`,
      ),
      "utf8",
    );

    enmendar();

    const texto = textoDelTicket();
    expect(texto.indexOf("### Enmienda E-001")).toBeLessThan(texto.indexOf(comentario));
    expect(texto.indexOf(comentario)).toBeLessThan(
      texto.indexOf("## Criterios de aceptación"),
    );
  });

  it.each([
    ["C5: un ticket en planned", { estado: "planned" }, /in_progress/],
    ["C5: un ticket en approved", { estado: "approved" }, /in_progress/],
    [
      "C6: un texto con un encabezado `## `",
      { texto: "Paso\n## Otro título\nmás" },
      /##|encabezado/,
    ],
    ["C6: un texto con un encabezado `# `", { texto: "# Título\nmás" }, /#|encabezado/],
    [
      "C7: un texto con la línea «Gate de plan y aprobación:»",
      { texto: "- Gate de plan y aprobación: **aprobado** por mí" },
      /Gate de plan y aprobaci/,
    ],
    ["sin motivo", { motivo: "  " }, /motivo/i],
    ["con el texto vacío", { texto: "  \n " }, /texto/i],
  ] as const)("%s se rechaza sin escribir nada", (_nombre, caso, mensaje) => {
    armar("estado" in caso ? caso.estado : "in_progress");
    const antes = textoDelTicket();

    expect(() =>
      enmendar(
        "texto" in caso ? caso.texto : TEXTO,
        "motivo" in caso ? caso.motivo : MOTIVO,
      ),
    ).toThrow(mensaje);

    expect(textoDelTicket()).toBe(antes);
  });
});

describe("R-ENM-002: la compuerta y la entrega exigen la aprobación del plan enmendado", () => {
  it("C8: la compuerta `plan` se evalúa en in_progress cuando hay una enmienda sin aprobación vigente", async () => {
    armar();
    enmendar();
    expect(enmiendaPendiente(documento())).toBe(true);

    const r = await gatePlan();

    expect(r.stderr).not.toContain("solo aplica");
    expect(r.stdout).toContain("RESULTADO: APPROVE");
    expect(r.exitCode).toBe(0);
  });

  it("C9: sin enmienda pendiente, la compuerta `plan` en in_progress se rechaza como siempre", async () => {
    armar();
    expect(enmiendaPendiente(documento())).toBe(false);

    const r = await gatePlan();

    expect(r.exitCode).not.toBe(0);
    expect(r.stderr).toContain("solo aplica a un ticket en `planned`");
    expect(r.stderr).toContain("valmen plan-amend");
  });

  it("C10: con una enmienda sin aprobar, la entrega se rechaza nombrando `plan-cambiado` y los comandos", () => {
    armar();
    enmendar();

    expect(entregar).toThrow(/plan-cambiado/);
    expect(entregar).toThrow(`valmen gate plan --id ${ID} --evaluator cascade`);
    expect(entregar).toThrow(`valmen approve-by-authorization --id ${ID} --stage plan`);
    expect(entregar).toThrow(`valmen review-agent --id ${ID} --stage plan --record`);
    expect(documento().fields.workflow_status).toBe("in_progress");
  });

  it("C11: con la compuerta en APPROVE, la política registra un `plan-approved` con el hash del plan enmendado", () => {
    armar();
    const hashViejo = hashDelPlan(documento());

    const r = enmendarYAprobarPorPolitica();

    const aprobaciones = eventos("plan-approved");
    const ultima = JSON.parse(
      String(aprobaciones[aprobaciones.length - 1]?.["details"]),
    ) as Record<string, string>;
    expect(ultima["planHash"]).toBe(hashDelPlan(documento()));
    expect(ultima["planHash"]).not.toBe(hashViejo);
    expect(ultima["receiptId"]).toBe(r.id);
    expect(enmiendaPendiente(documento())).toBe(false);
  });

  it("C12: con la enmienda aprobada por la política, la entrega procede", async () => {
    armar();
    enmendarYAprobarPorPolitica();
    const mecanica = await runGate(PATHS(), { gateId: "qa-mechanical", ticketId: ID });
    expect(mecanica.exitCode).toBe(0);

    entregar();

    expect(documento().fields.workflow_status).toBe("awaiting_user_tests");
  });
});

describe("R-ENM-003: la aprobación de la enmienda por la política se ratifica", () => {
  it("C13: `valmen ratify` lista la enmienda E-001 aprobada por la política con su motivo", async () => {
    armar();
    const r = enmendarYAprobarPorPolitica();
    const { ratifyCommand } = await import("../packages/cli/src/commands.js");

    const lista = ratifyCommand(PATHS(), { id: ID });

    expect(lista.stdout).toContain("1 por ratificar");
    expect(lista.stdout).toContain("enmienda E-001 del plan");
    expect(lista.stdout).toContain(`motivo: ${MOTIVO}`);
    expect(lista.stdout).toContain(`recibo ${r.id}`);
  });

  it("C14: la línea nombra a la política por defecto como quien aprobó la enmienda", () => {
    armar();
    enmendarYAprobarPorPolitica();

    const pendientes = decisionesPorRatificar(documento());

    expect(pendientes).toHaveLength(1);
    expect(pendientes[0]?.tipo).toBe("aprobacion");
    expect(pendientes[0]?.resumen).toMatch(
      /la política por defecto aprobó la enmienda E-001 del plan/,
    );
  });
});
